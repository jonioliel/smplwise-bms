"""CR-023 P2: electricity billing - customers, accounts, tariffs and VAT, the bill computation and its sealed snapshot,
numbering, the bill lifecycle, billing settings and the automatic generation at the end of each period.

Contracts: docs/architecture/ELECTRICITY_BILLING_API.md (REST), docs/architecture/ELECTRICITY_BILL_SNAPSHOT.md (the
document), docs/architecture/ELECTRICITY_BILLING_PROVIDER.md (what is read from the readings store). Owner decisions
2026-10-04 (rounds 1-3) win over the CR text where they differ.

Locking: the computation reads the readings store and the main database through a READ connection; only the short final
write (insert / seal / state change) takes the main write lock, and re-checks the row version it computed against."""
from __future__ import annotations

import base64
import bisect
import datetime as dt
import hashlib
import io
import json
import logging
import re
import sqlite3
from collections.abc import Callable, Generator, Mapping, Sequence
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path
from types import MappingProxyType
from typing import Any

from .. import __version__
from ..audit import audit
from ..db import Database, get_setting, new_id, now_iso, set_setting
from ..error_text import tpl
from ..errors import ApiError, conflict, field_error, not_found
from ..i18n import DEFAULT_LANG, Msg, cat
from .. import sysnote
from ..sysnote import note, notes_join
from . import account_span
from . import before_issue
from . import bill_catch_up
from . import bill_credit
from . import bill_part_measured
from . import bill_ledger as bl
from . import bill_readings
from . import bill_payments
from . import bill_removed
from . import bill_rounds
from . import how_to_pay
from . import energy_calendar as ecal
from . import energy_calibration as ecb
from . import energy_formula as fx
from . import energy_meters
from . import energy_periods as per
from . import energy_pricing as px
from . import energy_settings as es
from . import energy_tou as tou
from . import meter_ratio as mr
from . import safe_paths
from .customer_span import among
from .energy_billing_provider import BillingReadings, get_provider
from .energy_consumption import QUARTER_S, Anchor, MeterWindow, between, data_until, is_held, late_openings, meter_window
from ..test_reset import register_reset

log = logging.getLogger("smplwise.energy_billing")

SCHEMA = "arx.energy.bill_snapshot/1"
ENGINE = "arx.energy.billing/1"
SETTINGS_KEY = "energy.billing"  # registered in the energy settings registry below (own route /energy/billing-settings)
ISSUED_STATES = ("issued", "sent", "paid")
NOT_REPORTING_AFTER = dt.timedelta(minutes=60)  # the default; the effective value is energy.stale_after_minutes (stale_after(conn))
HISTORY_PERIODS = 12
AUTO_MAX_PER_ACCOUNT = 24
AUTO_RETRY = dt.timedelta(hours=6)
STATE_HE = {"draft": "טיוטה", "issued": "הונפק", "sent": "נשלח", "paid": "שולם", "void": "בוטל"}
# CR-BILL-LEDGER-A-2436: the sealed-bill lifecycle shared with water (services/bill_ledger.py); every name is a constant, never input
KIND = bl.BillKind(name="energy", table="energy_bills", events_table="energy_bill_events", quantity="kwh", resource_type="energy_bill",
                   audit_prefix="energy.", state_he=STATE_HE, issued_states=ISSUED_STATES, correction_columns="*",
                   # BILL-NUMBER-RESTORE-2790: the water bills too - after a restore to a new installation the ledger is empty (it is never in a backup)
                   number_tables=("energy_bill_numbers", "energy_bills", "water_bills"), account_table="energy_accounts",
                   accounts_table="energy_accounts", runs_table="energy_auto_runs", account_resource_type="energy_account", log_word="",
                   pdf_column="pdf_path")


def now_utc() -> dt.datetime:
    """The one clock seam of billing (tests pin it)."""
    return dt.datetime.now(dt.timezone.utc)


def _iso(at: dt.datetime | None) -> str | None:
    if at is None:
        return None
    return at.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse_iso(s: str | None) -> dt.datetime | None:
    if not s:
        return None
    return dt.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)


def _date(s: str) -> dt.date:
    return dt.date.fromisoformat(s)


def canonical(obj: Any) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def sha256_of(obj: Any) -> str:
    return hashlib.sha256(canonical(obj)).hexdigest()


def _err(status: int, code: str, message: str, **details: Any) -> ApiError:
    return ApiError(status, code, message, details=details)


def _kwh(wh: Decimal) -> Decimal:
    return wh / Decimal(1000)


def _fmt_local(at: dt.datetime, tz: str) -> str:
    return at.astimezone(per.zone(tz)).strftime("%d.%m.%Y %H:%M")


def _fmt_date(d: dt.date) -> str:
    return d.strftime("%d.%m.%Y")


# ====================================================================== settings

DEFAULT_SETTINGS: dict[str, Any] = {
    "revision": 0,
    "default_price_mode": "ex_vat",
    "payment_terms": {"mode": "net_days", "days": 14, "day_of_month": 15},
    "business": {"name": "", "registration_no": "", "address": "", "phone": "", "email": "", "accent_color": "#2767ed", "footer_note": ""},
    "numbering": {"customer_digits": 4, "format": "YYYY-MM-NNNN"},
    "auto": {"delay_hours": 6, "hold_climb": True},  # hold_climb: ELEC-CLIMB-WARN-2810, the electricity bills alone (water: water_settings.HOLD_CLIMB)
    "catch_up": {"hold": False, "tell": True},  # METER-CATCH-UP-HOLD-2820, the electricity bills alone (water: water_settings; services/bill_catch_up.py)
    "part_measured": {"hold": True},  # ELEC-PART-MEASURED-HOLD-2830, the electricity bills alone (water: water_settings.HOLD_PART)
    "silent": {"tell": False},  # BILL-SUBTRACTED-SILENT-2820, the electricity bills alone as well
    "logo": None,
    "pay_confirm": how_to_pay.CONFIRMS[0],
    "pay_on_paper": True,
    "paid_correction_to_pay": False,  # BILL-CORRECTION-PAID-2810: a correction of a bill that was marked as paid is an ordinary bill to pay
    "overpaid": bill_credit.NEXT_BILL,  # BILL-CREDIT-NEXT-2830: what was paid above a bill comes off the next one, or is only shown
    "explain_unused_reading": True,  # WATER-OPENING-READING-2830: a typed reading that does not change the bill says why; electricity and water
    "how_to_pay": how_to_pay.DEFAULT,  # RESIDENT-BILLS-2790: beside a bill that is to pay, and on its paper
}
_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")
# One registry of energy.* settings (services/energy_settings.py): the billing document is registered there with its own route.
es.register(es.SettingSpec(SETTINGS_KEY, DEFAULT_SETTINGS, "json", es.MANAGE, read_permission=es.BILLS, max_length=20000,
                           label_he="הגדרות החשבונות", own_route="/energy/billing-settings"))


def stale_after(conn: sqlite3.Connection, meter_id: str | None = None, held: bool = False) -> dt.timedelta:
    """A meter whose last report is older than this before the period end is 'not reporting': its own time, or energy.stale_after_minutes. `held`: its
    last reading waits to be confirmed (METER-FALSE-READING-2790), so a bill that ends after the reading before it says so at once."""
    if held:
        return dt.timedelta(0)
    try:
        row = energy_meters.get(conn, meter_id) if meter_id else None
        return dt.timedelta(minutes=energy_meters.silent_minutes(row, es.stale_after_minutes(conn)))
    except sqlite3.Error:
        return NOT_REPORTING_AFTER


def read_settings(conn: sqlite3.Connection) -> dict[str, Any]:
    raw = get_setting(conn, SETTINGS_KEY)
    out = json.loads(json.dumps(DEFAULT_SETTINGS))
    try:
        stored = json.loads(raw) if raw else {}
    except ValueError:
        stored = {}
    if isinstance(stored, dict):
        for k, v in stored.items():
            if k in out and isinstance(out[k], dict) and isinstance(v, dict):
                out[k].update({kk: vv for kk, vv in v.items() if kk in out[k]})
            elif k in out:
                out[k] = v
    out["numbering"]["format"] = "YYYY-MM-NNNN"
    out["pay_confirm"] = how_to_pay.confirms(out["pay_confirm"])
    out["how_to_pay"] = how_to_pay.stored(out["how_to_pay"])
    if not isinstance(out["business"][how_to_pay.NOTE], str):  # an archive that was changed by hand
        out["business"][how_to_pay.NOTE] = ""
    out["pay_on_paper"] = out["pay_on_paper"] is not False
    out["auto"]["hold_climb"] = out["auto"]["hold_climb"] is not False
    out["catch_up"] = {"hold": out["catch_up"]["hold"] is True, "tell": out["catch_up"]["tell"] is not False}
    out["part_measured"] = {"hold": out["part_measured"]["hold"] is not False}
    out["silent"] = {"tell": out["silent"]["tell"] is True}
    out["paid_correction_to_pay"] = out["paid_correction_to_pay"] is True
    out["overpaid"] = bill_credit.SHOW if out["overpaid"] == bill_credit.SHOW else bill_credit.NEXT_BILL
    out["explain_unused_reading"] = out["explain_unused_reading"] is not False
    return out


def update_settings(conn: sqlite3.Connection, patch: dict[str, Any], base_revision: int | None, by: str = "",
                    confirmed: str | None = None) -> tuple[dict[str, Any], list[str]]:
    """`by`: the name of whoever saves, kept beside "how to pay". `confirmed`: what he confirmed of it and of the fixed note (how_to_pay.must_confirm)."""
    cur = read_settings(conn)
    was, asks = how_to_pay.words(cur), cur["pay_confirm"] != "log"  # the setting that is there, whatever this request makes of it
    if base_revision is not None and base_revision != cur["revision"]:
        raise conflict("revision_conflict", "ההגדרות שונו בינתיים. יש לרענן ולנסות שוב.", current_revision=cur["revision"])
    patch = {k: v for k, v in patch.items() if v != {}}  # BILL-PAID-DIFFERENCE-2820: a section with nothing in it changes nothing
    if not patch:
        return cur, []
    changed: list[str] = []
    if "default_price_mode" in patch:
        if patch["default_price_mode"] not in ("ex_vat", "inc_vat"):
            raise _err(422, "validation", "מצב מחיר לא מוכר.", fields=["default_price_mode"])
        cur["default_price_mode"] = patch["default_price_mode"]
        changed.append("default_price_mode")
    if "payment_terms" in patch:
        t = {**cur["payment_terms"], **patch["payment_terms"]}
        if t["mode"] not in ("net_days", "day_of_month") or not (0 <= int(t["days"]) <= 120) or not (1 <= int(t["day_of_month"]) <= 31):
            raise _err(422, "validation", "תנאי התשלום אינם תקינים.", fields=["payment_terms"])
        cur["payment_terms"] = {"mode": t["mode"], "days": int(t["days"]), "day_of_month": int(t["day_of_month"])}
        changed.append("payment_terms")
    if "business" in patch:
        b = {**cur["business"], **patch["business"]}
        if b.get("accent_color") and not _COLOR.match(b["accent_color"]):
            raise _err(422, "validation", "צבע לא תקין (#RRGGBB).", fields=["business.accent_color"])
        cur["business"] = {k: str(b.get(k) or "")[:500] for k in DEFAULT_SETTINGS["business"]}
        changed.append("business")
    if "numbering" in patch:
        d = int(patch["numbering"].get("customer_digits", cur["numbering"]["customer_digits"]))
        if not 4 <= d <= 9:
            raise _err(422, "validation", "מספר הספרות של מספר לקוח הוא 4 עד 9.", fields=["numbering.customer_digits"])
        cur["numbering"]["customer_digits"] = d
        changed.append("numbering")
    if "auto" in patch:
        h = int(patch["auto"].get("delay_hours", cur["auto"]["delay_hours"]))
        if not 0 <= h <= 72:
            raise _err(422, "validation", "ההשהיה היא 0 עד 72 שעות.", fields=["auto.delay_hours"])
        cur["auto"]["delay_hours"] = h
        cur["auto"]["hold_climb"] = patch["auto"].get("hold_climb", cur["auto"]["hold_climb"])
        changed.append("auto")
    if "catch_up" in patch:
        cur["catch_up"].update(patch["catch_up"])
        changed.append("catch_up")
    if "part_measured" in patch:
        cur["part_measured"].update(patch["part_measured"])
        changed.append("part_measured")
    if "silent" in patch:
        cur["silent"].update(patch["silent"])
        changed.append("silent")
    if "how_to_pay" in patch:
        cur["how_to_pay"] = how_to_pay.changed(cur["how_to_pay"], patch["how_to_pay"], by, now_iso())
        changed.append("how_to_pay")
    if "pay_confirm" in patch:
        cur["pay_confirm"] = patch["pay_confirm"]
        changed.append("pay_confirm")
    if "pay_on_paper" in patch:
        cur["pay_on_paper"] = patch["pay_on_paper"]
        changed.append("pay_on_paper")
    if "paid_correction_to_pay" in patch:
        cur["paid_correction_to_pay"] = patch["paid_correction_to_pay"] is True
        changed.append("paid_correction_to_pay")
    if "overpaid" in patch:
        cur["overpaid"] = patch["overpaid"]
        changed.append("overpaid")
    if "explain_unused_reading" in patch:
        cur["explain_unused_reading"] = patch["explain_unused_reading"] is not False
        changed.append("explain_unused_reading")
    if asks:
        how_to_pay.must_confirm(was, how_to_pay.words(cur), confirmed)
    cur["revision"] += 1
    _store_settings(conn, cur)
    return cur, changed


def _store_settings(conn: sqlite3.Connection, s: dict[str, Any]) -> None:
    set_setting(conn, SETTINGS_KEY, json.dumps(s, ensure_ascii=False, sort_keys=True))


# ---------------------------------------------------------------- logo (content addressed, never deleted while referenced)

LOGO_MAX_PX = 800  # services/bill_pdf_logo.MAX_LOGO_SIDE
LOGO_ERROR_HE = {
    "logo_empty": "לא נבחר קובץ לוגו.",
    "logo_too_large": "הלוגו חייב להיות PNG או JPEG עד 1MB.",
    "logo_type": "הלוגו חייב להיות PNG או JPEG עד 1MB.",
    "logo_dimensions": "תמונת הלוגו גדולה מדי.",
    "logo_undecodable": "לא ניתן לקרוא את קובץ הלוגו.",
}


def store_logo(conn: sqlite3.Connection, data_dir: Path, content: bytes) -> dict[str, Any]:
    """The upload goes through the PDF renderer's own logo rules (services/bill_pdf_logo.sanitize_logo: PNG/JPEG by magic bytes,
    <= 1 MB, <= 25 megapixels, scaled to <= 800 px, metadata dropped, re-encoded as a new PNG), so a logo that is accepted
    here is never dropped at render time."""
    from PIL import Image

    from .bill_pdf_logo import LogoError, sanitize_logo

    try:
        png = sanitize_logo(content)
        with Image.open(io.BytesIO(png)) as im:
            width, height = im.size
    except LogoError as exc:
        code = str(exc)
        raise ApiError(422, "logo_invalid", LOGO_ERROR_HE.get(code, LOGO_ERROR_HE["logo_undecodable"]), details={"code": code}) from None
    digest = hashlib.sha256(png).hexdigest()
    rel = f"energy/assets/{digest}.png"
    path = data_dir / rel
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        tmp.write_bytes(png)
        tmp.replace(path)
    conn.execute("INSERT OR IGNORE INTO energy_assets(sha256, kind, mime, width, height, storage_path, created_at) VALUES (?, 'logo', 'image/png', ?, ?, ?, ?)",
                 (digest, width, height, rel, now_iso()))
    s = read_settings(conn)
    s["logo"] = {"sha256": digest, "mime": "image/png", "width": width, "height": height}
    s["revision"] += 1
    _store_settings(conn, s)
    return s["logo"]


def clear_logo(conn: sqlite3.Connection) -> None:
    s = read_settings(conn)
    s["logo"] = None
    s["revision"] += 1
    _store_settings(conn, s)


def logo_bytes(conn: sqlite3.Connection, data_dir: Path, sha: str | None) -> bytes | None:
    if not sha:
        return None
    row = conn.execute("SELECT storage_path FROM energy_assets WHERE sha256 = ?", (sha,)).fetchone()
    if not row:
        return None
    p = data_dir / row["storage_path"]
    try:
        data = p.read_bytes()
    except OSError:
        return None
    return data if hashlib.sha256(data).hexdigest() == sha else None


def stored_pdf(data_dir: Path, bill: sqlite3.Row) -> bytes | None:
    """The stored PDF of an issued bill, as it was sealed; None when there is none, it is not the file that was stored, or the row names a
    path outside energy/bills/ (CR-PATH-CONFINE-2438, 05:P2-13: treated like a missing file - the bill is drawn again from its snapshot)."""
    if not bill["pdf_path"] or not bill["pdf_sha256"]:
        return None
    path = safe_paths.column_file(data_dir, "energy_bills", "pdf_path", bill)
    try:
        data = path.read_bytes() if path is not None else None
    except OSError:
        return None
    return data if data is not None and hashlib.sha256(data).hexdigest() == bill["pdf_sha256"] else None


# ====================================================================== customers

_DIGITS = re.compile(r"^[0-9]{1,9}$")
CONTACT_FIELDS = ("address", "phone", "email", "tax_id", "notes")


def _pad(number: str, digits: int) -> str:
    return number.lstrip("0").rjust(digits, "0") if number.strip("0") else "0".rjust(digits, "0")


def next_customer_number(conn: sqlite3.Connection) -> str:
    digits = read_settings(conn)["numbering"]["customer_digits"]
    best = 0
    for (n,) in conn.execute("SELECT customer_number FROM energy_customers").fetchall():
        if n.isdigit():
            best = max(best, int(n))
    return str(best + 1).rjust(digits, "0")


def customer_dict(conn: sqlite3.Connection, row: sqlite3.Row, contact: bool, only: frozenset[str] | None = None) -> dict[str, Any]:
    """`only`: the accounts that are counted (services/customer_span.py); None: all."""
    mine, args = among("id", only)
    n = conn.execute(f"SELECT COUNT(*) FROM energy_accounts WHERE customer_id = ? AND deleted_at IS NULL{mine}", (row["id"], *args)).fetchone()[0]
    out = {"id": row["id"], "customer_number": row["customer_number"], "name": row["name"], "revision": row["revision"],
           "created_at": row["created_at"], "updated_at": row["updated_at"], "account_count": n}
    if contact:
        out.update({k: row[k] for k in CONTACT_FIELDS})
    return out


def get_customer(conn: sqlite3.Connection, cid: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM energy_customers WHERE id = ? AND deleted_at IS NULL", (cid,)).fetchone()
    if not row:
        raise not_found("הלקוח לא נמצא.")
    return row


def _customer_number(conn: sqlite3.Connection, raw: str | None, exclude_id: str | None = None) -> str:
    digits = read_settings(conn)["numbering"]["customer_digits"]
    if raw is None or str(raw).strip() == "":
        return next_customer_number(conn)
    raw = str(raw).strip()
    if not _DIGITS.match(raw):
        raise _err(422, "validation", "מספר לקוח חייב להכיל ספרות בלבד (עד 9).", fields=["customer_number"])
    num = _pad(raw, digits)
    clash = conn.execute("SELECT id FROM energy_customers WHERE customer_number = ? AND id IS NOT ?", (num, exclude_id)).fetchone()
    if clash:
        raise conflict("customer_number_taken", "מספר הלקוח כבר בשימוש.", customer_number=num)
    return num


def create_customer(conn: sqlite3.Connection, actor_id: str | None, body: dict[str, Any]) -> str:
    num = _customer_number(conn, body.get("customer_number"))
    cid = new_id()
    now = now_iso()
    conn.execute(
        "INSERT INTO energy_customers(id, customer_number, name, address, phone, email, tax_id, notes, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (cid, num, body["name"].strip(), *(str(body.get(k) or "").strip() for k in CONTACT_FIELDS), actor_id, now, now),
    )
    return cid


def update_customer(conn: sqlite3.Connection, cid: str, body: dict[str, Any]) -> list[str]:
    row = get_customer(conn, cid)
    if body["base_revision"] != row["revision"]:
        raise conflict("revision_conflict", "הלקוח שונה בינתיים. יש לרענן ולנסות שוב.", current_revision=row["revision"])
    fields: dict[str, Any] = {}
    if "customer_number" in body and body["customer_number"] is not None:
        num = _customer_number(conn, body["customer_number"], exclude_id=cid)
        if num != row["customer_number"]:
            if conn.execute("SELECT 1 FROM energy_bills WHERE customer_id = ? AND number IS NOT NULL LIMIT 1", (cid,)).fetchone() or _has_numbered_water_bills(conn, cid):
                raise conflict("customer_number_locked", "ללקוח יש חשבונות ממוספרים; מספר הלקוח אינו ניתן לשינוי.")
            fields["customer_number"] = num
    if body.get("name") is not None:
        fields["name"] = body["name"].strip()
    for k in CONTACT_FIELDS:
        if body.get(k) is not None:
            fields[k] = str(body[k]).strip()
    if fields:
        sets = ", ".join(f"{k} = ?" for k in fields)
        conn.execute(f"UPDATE energy_customers SET {sets}, revision = revision + 1, updated_at = ? WHERE id = ?", (*fields.values(), now_iso(), cid))
    return sorted(fields)


def _has_water_accounts(conn: sqlite3.Connection, cid: str) -> bool:
    """CR-WATER78 section 16: the customer card is shared with the water accounts (water_accounts.customer_id); before that migration
    the table does not exist and nothing is held."""
    try:
        return conn.execute("SELECT 1 FROM water_accounts WHERE customer_id = ? AND deleted_at IS NULL LIMIT 1", (cid,)).fetchone() is not None
    except sqlite3.OperationalError:
        return False


def delete_customer(conn: sqlite3.Connection, cid: str, base_revision: int) -> dict[str, int]:
    """Returns what else it did, for the log: his stays that ended with it (services/customer_places.billing_removed)."""
    row = get_customer(conn, cid)
    if base_revision != row["revision"]:
        raise conflict("revision_conflict", "הלקוח שונה בינתיים. יש לרענן ולנסות שוב.", current_revision=row["revision"])
    if conn.execute("SELECT 1 FROM energy_accounts WHERE customer_id = ? AND deleted_at IS NULL LIMIT 1", (cid,)).fetchone() or _has_water_accounts(conn, cid):
        raise conflict("customer_has_accounts", "ללקוח יש קבוצות מונים פעילות. יש להעביר או למחוק אותן קודם.")
    # contact details are erased; the customer number stays reserved; issued bills keep their own snapshot copy
    conn.execute("UPDATE energy_customers SET deleted_at = ?, address = '', phone = '', email = '', tax_id = '', notes = '', revision = revision + 1, updated_at = ? WHERE id = ?",
                 (now_iso(), now_iso(), cid))
    from . import customer_places

    ended = customer_places.billing_removed(conn, row)
    return {"stays_ended": ended} if ended else {}


# ====================================================================== tariffs and VAT

def _definition_of(row: sqlite3.Row) -> tou.Definition | None:
    """The time-of-use definition of a version row (None for a fixed price). Stored definitions were validated on save; a
    row that no longer parses (hand-edited database) stops the computation with a clear error instead of a wrong bill."""
    raw = row["definition_json"]
    if not raw:
        return None
    try:
        return tou.parse_definition(json.loads(raw))
    except (ValueError, tou.TouError):
        raise _err(422, "tariff_definition_invalid", "הגדרת התעריף לפי שעות פגומה. יש לפתוח את התעריף ולשמור אותו מחדש.", version_id=row["id"]) from None


def price_versions(conn: sqlite3.Connection, tariff_id: str) -> list[px.PriceVersion]:
    return [px.PriceVersion(r["id"], _date(r["effective_from"]), Decimal(r["price"]), r["price_mode"], _definition_of(r))
            for r in conn.execute("SELECT * FROM energy_tariff_versions WHERE tariff_id = ? ORDER BY effective_from", (tariff_id,)).fetchall()]


def tou_error(e: tou.TouError) -> ApiError:
    """ADR019-FAMILY678-2520 (D1): `fields` names the definition path, `problems` its code (the text is the envelope's own message, so the
    problem carries none); the issue list is still sent as `errors`."""
    field = f"definition.{e.path}" if e.path else "definition"
    return field_error(e.message_he, problems=[{"field": field, "code": e.code}], code="tariff_definition_invalid", legacy={"errors": [e.as_dict()]})


def parse_definition_input(definition: Any) -> tou.Definition:
    try:
        return tou.parse_definition(definition)
    except tou.TouError as e:
        raise tou_error(e) from None


def vat_rates(conn: sqlite3.Connection) -> list[px.VatRate]:
    return [px.VatRate(r["id"], _date(r["effective_from"]), Decimal(r["rate_percent"]))
            for r in conn.execute("SELECT * FROM energy_vat_rates ORDER BY effective_from").fetchall()]


def get_tariff(conn: sqlite3.Connection, tid: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM energy_tariffs WHERE id = ? AND deleted_at IS NULL", (tid,)).fetchone()
    if not row:
        raise not_found("התעריף לא נמצא.")
    return row


def _en(name_en: str) -> dict[str, str]:
    """A TOU line's season / band carries `name_en` only when the tariff has an English name for it (CR-BE-SMALL-2440)."""
    return {"name_en": name_en} if name_en else {}


def _version_dict(v: sqlite3.Row) -> dict[str, Any]:
    """A version for the API. A time-of-use version carries its definition (prices per season and band) and no flat price."""
    out: dict[str, Any] = {"id": v["id"], "effective_from": v["effective_from"], "price": v["price"], "price_mode": v["price_mode"], "created_at": v["created_at"]}
    if v["definition_json"]:
        d = json.loads(v["definition_json"])
        out.update({"price": None, "definition": d, "definition_sha256": tou.definition_sha256(d), "names_en": tou.names_en(d)})
    return out


def tariff_dict(conn: sqlite3.Connection, row: sqlite3.Row, today: dt.date) -> dict[str, Any]:
    versions = conn.execute("SELECT * FROM energy_tariff_versions WHERE tariff_id = ? ORDER BY effective_from", (row["id"],)).fetchall()
    vs = [_version_dict(v) for v in versions]
    cur = None
    for v in vs:
        if v["effective_from"] <= today.isoformat():
            cur = v
    used = conn.execute("SELECT COUNT(*) FROM energy_accounts WHERE tariff_id = ? AND deleted_at IS NULL", (row["id"],)).fetchone()[0]
    return {"id": row["id"], "name": row["name"], "currency": row["currency"], "kind": row["kind"], "versions": vs, "current": cur, "used_by": used}


def _version_used(conn: sqlite3.Connection, version_id: str, field: str) -> bool:
    for (snap,) in conn.execute("SELECT snapshot_json FROM energy_bills WHERE state IN ('issued','sent','paid','void') AND number IS NOT NULL").fetchall():
        try:
            lines = json.loads(snap).get("lines") or []
        except ValueError:
            continue
        if any(ln.get(field) == version_id for ln in lines):
            return True
    return False


def _water_vat_used(conn: sqlite3.Connection, vid: str) -> bool:
    """LOWS-BACKEND-2550 (D-06): the VAT table is shared with water billing (water_billing.vat_rates); a numbered water bill's lines name the
    rate they used. A database before the water billing tables holds nothing."""
    try:
        rows = conn.execute("SELECT snapshot_json FROM water_bills WHERE number IS NOT NULL").fetchall()
    except sqlite3.OperationalError:
        return False
    for (snap,) in rows:
        try:
            lines = json.loads(snap).get("lines") or []
        except ValueError:
            continue
        if any(isinstance(ln, dict) and ln.get("vat_rate_id") == vid for ln in lines):
            return True
    return False


def _has_numbered_water_bills(conn: sqlite3.Connection, cid: str) -> bool:
    """LOWS-BACKEND-2550 (D-07): the customer card is shared with water; its numbered water bills hold the customer number too."""
    try:
        return conn.execute("SELECT 1 FROM water_bills WHERE customer_id = ? AND number IS NOT NULL LIMIT 1", (cid,)).fetchone() is not None
    except sqlite3.OperationalError:
        return False


TOU_PRICE_PLACEHOLDER = "0.0000"  # energy_tariff_versions.price is NOT NULL; a time-of-use version's prices live in its definition


def _definition_text(definition: tou.Definition | None) -> str | None:
    return json.dumps(definition.raw, ensure_ascii=False, sort_keys=True, separators=(",", ":")) if definition is not None else None


def add_tariff_version(conn: sqlite3.Connection, tid: str, actor_id: str | None, effective_from: dt.date, price: Decimal | None, mode: str,
                       definition: tou.Definition | None = None) -> str:
    if conn.execute("SELECT 1 FROM energy_tariff_versions WHERE tariff_id = ? AND effective_from = ?", (tid, effective_from.isoformat())).fetchone():
        raise conflict("version_exists", "כבר קיים מחיר מאותו תאריך.")
    vid = new_id()
    conn.execute("INSERT INTO energy_tariff_versions(id, tariff_id, effective_from, price, price_mode, definition_json, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                 (vid, tid, effective_from.isoformat(), TOU_PRICE_PLACEHOLDER if definition is not None else str(price), mode, _definition_text(definition), actor_id, now_iso()))
    conn.execute("UPDATE energy_tariffs SET updated_at = ? WHERE id = ?", (now_iso(), tid))
    return vid


def _hdate(day: dt.date) -> str:
    return day.strftime("%d.%m.%Y")


def _sealed_periods(conn: sqlite3.Connection, version_ids: set[str]) -> list[tuple[dt.date, dt.date, dt.date, set[str]]]:
    """Periods (start inclusive, end exclusive) of sealed bills whose lines used one of `version_ids`, the first day that is not theirs alone (the
    last day itself when the bill ends inside it, TURNOVER-HOUR-REST-2810), and the versions they used."""
    out: list[tuple[dt.date, dt.date, dt.date, set[str]]] = []
    for row in conn.execute("SELECT period_start, period_end, snapshot_json FROM energy_bills WHERE state IN ('issued','sent','paid','void') AND number IS NOT NULL").fetchall():
        try:
            snapshot = json.loads(row["snapshot_json"])
        except ValueError:
            continue
        used = {ln.get("tariff_version_id") for ln in snapshot.get("lines") or []} & version_ids
        if used:
            end = _date(row["period_end"])
            out.append((_date(row["period_start"]), end, end - dt.timedelta(days=1) if "to_time" in (snapshot.get("period") or {}) else end, used))
    return out


def plan_version_change(conn: sqlite3.Connection, tid: str, target: sqlite3.Row, effective_from: dt.date, price: Decimal | None, mode: str,
                        definition: tou.Definition | None = None) -> dict[str, Any]:
    """What a correction of `target` would do. A sealed bill never changes: when one covers the span the correction touches,
    the old price stays and the corrected one starts after the last sealed period (`later_only`): on its last day, when it ends inside
    that day, for the hours of whoever entered then (bill_ledger.prices_kept keeps the price of the hours before them). A time-of-use version is
    compared by its definition (hours, seasons, prices), a fixed one by its price."""
    old_from = _date(target["effective_from"])
    old_def = json.loads(target["definition_json"]) if target["definition_json"] else None
    if definition is not None:
        same_value = old_def is not None and tou.definition_sha256(old_def) == definition.sha256()
    else:
        same_value = old_def is None and price == Decimal(target["price"])
    if effective_from == old_from and same_value and mode == target["price_mode"]:
        raise conflict("nothing_changed", "לא בוצע שינוי במחיר.")
    others = [_date(r["effective_from"]) for r in conn.execute("SELECT effective_from FROM energy_tariff_versions WHERE tariff_id = ? AND id != ?", (tid, target["id"])).fetchall()]
    if effective_from in others:
        raise conflict("version_exists", "כבר קיים מחיר מהתאריך הזה. יש לערוך אותו במקום.")
    lo, anchor = min(old_from, effective_from), max(old_from, effective_from)
    nxt = min((d for d in others if d > anchor), default=None)
    ids = {r["id"] for r in conn.execute("SELECT id FROM energy_tariff_versions WHERE tariff_id = ?", (tid,)).fetchall()}
    vid = target["id"]
    # a bill that ends inside the first day of the span has no hours of it, unless it was issued with this very price
    sealed = [(b, free, used) for a, b, free, used in _sealed_periods(conn, ids) if (free > lo or (b > lo and vid in used)) and (nxt is None or a < nxt)]
    old = {"effective_from": old_from.isoformat(), "price": target["price"] if old_def is None else None, "price_mode": target["price_mode"]}
    new = {"effective_from": effective_from.isoformat(), "price": str(price) if definition is None else None, "price_mode": mode}
    if old_def is not None:
        old["definition_sha256"] = tou.definition_sha256(old_def)
    if definition is not None:
        new["definition"] = definition.raw
        new["definition_sha256"] = definition.sha256()
    if not sealed:
        n = len(_drafts_in_range(conn, tid, lo, nxt))
        return {"kind": "in_place", "applies_from": effective_from.isoformat(), "old": old, "new": new, "drafts": n, "range_to": nxt.isoformat() if nxt else None,
                "message_he": "המחיר יוחלף. התחזית וחשבונות עתידיים יחושבו במחיר החדש." + _drafts_he(n)}
    apply_from = max(effective_from, *(free for _, free, _ in sealed))
    # another price has the day that was split; the corrected one itself may have it, and is then replaced there (apply_version_change), if no bill used it
    if apply_from in others or (apply_from == old_from and any(vid in used for _, _, used in sealed)):
        apply_from = max(effective_from, *(b for b, _, _ in sealed))
    if apply_from in others or (nxt is not None and apply_from >= nxt):
        raise conflict("tariff_period_sealed", "החשבונות שכבר הופקו נשענים על המחיר הזה ולא ניתן לתקן אותו. הוסיפו מחיר חדש מתאריך מאוחר יותר.")
    if any(apply_from < d < old_from for d in others):  # that one would be in force from its own day on, instead of the corrected one
        raise conflict("version_between", "יש מחיר אחר בין התאריך החדש לתאריך של המחיר הזה, והוא היה מחליף את המחיר המתוקן. תקנו את המחיר בלי להזיז אותו, או מחקו קודם את המחיר האחר.")
    new["effective_from"] = apply_from.isoformat()
    n = len(_drafts_in_range(conn, tid, apply_from, nxt))
    return {"kind": "later_only", "applies_from": apply_from.isoformat(), "old": old, "new": new, "drafts": n, "range_to": nxt.isoformat() if nxt else None,
            "message_he": f"החשבונות שכבר הופקו לא ישתנו. המחיר המתוקן יחול מ-{_hdate(apply_from)}." + _drafts_he(n)}


def _drafts_he(n: int) -> str:
    return "" if n == 0 else (" טיוטה אחת תחושב מחדש." if n == 1 else f" {n} טיוטות יחושבו מחדש.")


def _drafts_in_range(conn: sqlite3.Connection, tid: str, lo: dt.date, hi: dt.date | None) -> list[sqlite3.Row]:
    """Draft bills (never issued ones) of accounts on this tariff whose period touches [lo, hi)."""
    rows = conn.execute("""SELECT b.* FROM energy_bills b JOIN energy_accounts a ON a.id = b.account_id
                           WHERE b.state = 'draft' AND a.tariff_id = ? AND a.deleted_at IS NULL AND b.period_end > ?""", (tid, lo.isoformat())).fetchall()
    return [r for r in rows if hi is None or _date(r["period_start"]) < hi]


def recompute_drafts(conn: sqlite3.Connection, provider: Any, tid: str, plan: dict[str, Any], actor: Any | None, request_id: str | None) -> dict[str, Any]:
    """After a correction of a price: recompute the draft bills in the corrected range."""
    lo = _date(plan["applies_from"]) if plan["kind"] == "later_only" else _date(min(plan["old"]["effective_from"], plan["new"]["effective_from"]))
    hi = _date(plan["range_to"]) if plan.get("range_to") else None
    return _recompute(conn, provider, _drafts_in_range(conn, tid, lo, hi), actor, request_id, "energy.bill.recalculate_after_price_correction", {"tariff_id": tid})


def drafts_of_meter(conn: sqlite3.Connection, meter_id: str, day: dt.date) -> list[sqlite3.Row]:
    """METERS-RATIO-2790: the draft bills of the accounts that use the meter whose period goes on after the start of `day`."""
    return conn.execute("""SELECT b.* FROM energy_bills b JOIN energy_accounts a ON a.id = b.account_id
                           WHERE b.state = 'draft' AND a.deleted_at IS NULL AND b.period_end > ?
                             AND EXISTS (SELECT 1 FROM energy_account_meters m WHERE m.account_id = a.id AND m.meter_id = ?) ORDER BY b.period_start""",
                        (day.isoformat(), meter_id)).fetchall()


def recompute_meter_drafts(conn: sqlite3.Connection, provider: Any, meter_id: str, day: dt.date, actor: Any | None, request_id: str | None) -> dict[str, Any]:
    """After a correction of a meter's transformer ratio from `day` on."""
    return _recompute(conn, provider, drafts_of_meter(conn, meter_id, day), actor, request_id, "energy.bill.recalculate_after_ratio_correction", {"meter_id": meter_id})


def _recompute(conn: sqlite3.Connection, provider: Any, drafts: list[sqlite3.Row], actor: Any | None, request_id: str | None, action: str,
               details: dict[str, Any]) -> dict[str, Any]:
    """Recompute draft bills, one savepoint each. A failing draft is reported and never rolls the correction back."""
    done: list[str] = []
    failed: list[dict[str, str]] = []
    for bill in drafts:
        conn.execute("SAVEPOINT recompute_draft")
        try:
            acc = bl.owned(get_account(conn, bill["account_id"]), bill)
            p = per.Period(_date(bill["period_start"]), _date(bill["period_end"]))
            replaces = get_bill(conn, bill["replaces_bill_id"]) if bill["replaces_bill_id"] else None
            comp = compute(conn, provider, acc, p, origin=bill["origin"], replaces=replaces, bill_id=bill["id"])
            store_recalculated(conn, bill, comp, actor, request_id, bill["row_version"])
            _audit(conn, actor, action, "energy_bill", bill["id"], request_id, details)
            conn.execute("RELEASE SAVEPOINT recompute_draft")
            done.append(bill["id"])
        except Exception as e:  # noqa: BLE001 - reported to the caller, the correction stays
            conn.execute("ROLLBACK TO SAVEPOINT recompute_draft")
            conn.execute("RELEASE SAVEPOINT recompute_draft")
            failed.append({"bill_id": bill["id"], "reason": getattr(e, "user_message", None) or "החישוב נכשל"})
    return {"recomputed": len(done), "failed": failed}


def apply_version_change(conn: sqlite3.Connection, tid: str, actor_id: str | None, target: sqlite3.Row, plan: dict[str, Any]) -> str:
    new = plan["new"]
    definition = tou.parse_definition(new["definition"]) if new.get("definition") is not None else None
    # `later_only` on or before its own day: no bill used it, so it is replaced and does not come back after the corrected one
    if plan["kind"] == "in_place" or new["effective_from"] <= target["effective_from"]:
        conn.execute("UPDATE energy_tariff_versions SET effective_from = ?, price = ?, price_mode = ?, definition_json = ? WHERE id = ?",
                     (new["effective_from"], TOU_PRICE_PLACEHOLDER if definition is not None else new["price"], new["price_mode"], _definition_text(definition), target["id"]))
        conn.execute("UPDATE energy_tariffs SET updated_at = ? WHERE id = ?", (now_iso(), tid))
        return target["id"]
    return add_tariff_version(conn, tid, actor_id, _date(new["effective_from"]), Decimal(new["price"]) if definition is None else None, new["price_mode"], definition)


def delete_tariff_version(conn: sqlite3.Connection, tid: str, vid: str) -> None:
    row = conn.execute("SELECT * FROM energy_tariff_versions WHERE id = ? AND tariff_id = ?", (vid, tid)).fetchone()
    if not row:
        raise not_found("גרסת המחיר לא נמצאה.")
    if conn.execute("SELECT COUNT(*) FROM energy_tariff_versions WHERE tariff_id = ?", (tid,)).fetchone()[0] <= 1:
        raise conflict("tariff_in_use", "זה המחיר היחיד של התעריף.")
    if _version_used(conn, vid, "tariff_version_id"):
        raise conflict("tariff_in_use", "המחיר שימש בחשבון שהונפק ואינו ניתן למחיקה.")
    conn.execute("DELETE FROM energy_tariff_versions WHERE id = ?", (vid,))


def delete_tariff(conn: sqlite3.Connection, tid: str) -> None:
    get_tariff(conn, tid)
    if conn.execute("SELECT 1 FROM energy_accounts WHERE tariff_id = ? AND deleted_at IS NULL LIMIT 1", (tid,)).fetchone():
        raise conflict("tariff_in_use", "התעריף משמש קבוצת מונים פעילה.")
    conn.execute("UPDATE energy_tariffs SET deleted_at = ?, updated_at = ? WHERE id = ?", (now_iso(), now_iso(), tid))


def add_vat(conn: sqlite3.Connection, actor_id: str | None, effective_from: dt.date, rate: Decimal) -> str:
    if conn.execute("SELECT 1 FROM energy_vat_rates WHERE effective_from = ?", (effective_from.isoformat(),)).fetchone():
        raise conflict("version_exists", "כבר קיים שיעור מע״מ מאותו תאריך.")
    vid = new_id()
    conn.execute("INSERT INTO energy_vat_rates(id, effective_from, rate_percent, created_by, created_at) VALUES (?, ?, ?, ?, ?)",
                 (vid, effective_from.isoformat(), px.pct_str(rate), actor_id, now_iso()))
    return vid


def vat_ids_used(conn: sqlite3.Connection) -> set[str]:
    """UTIL-FOLLOWUPS-2580 (review CU2-28 b): the VAT rates a numbered bill used (electricity: issued / sent / paid / void; water: every
    numbered bill - the table is shared, LOWS-BACKEND-2550 D-06). Each snapshot is parsed once for the whole list."""
    used: set[str] = set()
    rows = list(conn.execute("SELECT snapshot_json FROM energy_bills WHERE state IN ('issued','sent','paid','void') AND number IS NOT NULL").fetchall())
    try:
        rows += conn.execute("SELECT snapshot_json FROM water_bills WHERE number IS NOT NULL").fetchall()
    except sqlite3.OperationalError:  # a database before the water billing tables
        pass
    for (snap,) in rows:
        try:
            lines = json.loads(snap).get("lines") or []
        except (ValueError, AttributeError):
            continue
        used.update(str(ln["vat_rate_id"]) for ln in lines if isinstance(ln, dict) and ln.get("vat_rate_id"))
    return used


def delete_vat(conn: sqlite3.Connection, vid: str) -> sqlite3.Row:
    """Delete a VAT rate no numbered bill used (a wrongly typed rate, a scheduled rate that will not come); returns the deleted row for
    the audit. A rate a bill used is refused (`tariff_in_use`, kept for the existing clients) - the bill is the record of it."""
    row = conn.execute("SELECT * FROM energy_vat_rates WHERE id = ?", (vid,)).fetchone()
    if not row:
        raise not_found("שיעור המע״מ לא נמצא.")
    if _version_used(conn, vid, "vat_rate_id") or _water_vat_used(conn, vid):
        raise conflict("tariff_in_use", "שיעור המע״מ שימש בחשבון שהונפק ואינו ניתן למחיקה.")
    conn.execute("DELETE FROM energy_vat_rates WHERE id = ?", (vid,))
    return row


# ====================================================================== accounts

def get_account(conn: sqlite3.Connection, aid: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM energy_accounts WHERE id = ? AND deleted_at IS NULL", (aid,)).fetchone()
    if not row:
        raise not_found("קבוצת המונים לא נמצאה.")
    return row


def get_account_any(conn: sqlite3.Connection, aid: str) -> sqlite3.Row:
    """Also a deleted account (its issued bills stay: marks and corrections keep working)."""
    row = conn.execute("SELECT * FROM energy_accounts WHERE id = ?", (aid,)).fetchone()
    if not row:
        raise not_found("קבוצת המונים לא נמצאה.")
    return row


def cycle_of(acc: sqlite3.Row | dict) -> per.Cycle:
    return per.Cycle(int(acc["period_months"]), int(acc["period_anchor_day"]), int(acc["period_anchor_month"]), _date(acc["first_period_start"]))


def meter_names(provider: BillingReadings, ids: list[str] | None = None, include_retired: bool = True) -> dict[str, str]:
    names = {m.id: m.display_name for m in provider.list_meters(include_retired=include_retired)}
    return names if ids is None else {i: names[i] for i in ids if i in names}


def formula_from_input(provider: BillingReadings, formula: dict[str, Any]) -> fx.Compiled:
    """{text} or {ast} -> a compiled formula over meters the readings store knows (not retired). Raises fx.FormulaError."""
    names = meter_names(provider, include_retired=False)
    if "ast" in formula and formula["ast"] is not None:
        ast = fx.validate_ast(formula["ast"])
    elif isinstance(formula.get("text"), str):
        ast = fx.parse_text(formula["text"], names)
    else:
        raise fx.FormulaError("empty")
    return fx.compile_formula(ast, known=names.keys())


def formula_api(provider: BillingReadings, ast: dict[str, Any], names: Mapping[str, str] | None = None) -> dict[str, Any]:
    """`names`: those of all the meters, when they were read already."""
    ids = fx.meter_ids(ast)
    names = meter_names(provider, ids) if names is None else {i: names[i] for i in ids if i in names}
    return {"ast": ast, "text": fx.to_text(ast, names), "sentence_he": fx.sentence_he(ast, names), "meter_ids": ids}


def formula_error(e: fx.FormulaError, field: str = "formula") -> ApiError:
    """ADR019-FAMILY678-2520 (D1): the refused formula names the body field that carries it (`formula`; `preset` for the preset routes) with
    the formula's own code; the text is the envelope's message, `errors` (with the position) is still sent."""
    issue = e.as_dict()
    return field_error(issue["message"], problems=[{"field": field, "code": e.code}], code="formula_invalid", legacy={"errors": [issue]})


def _account_fields(conn: sqlite3.Connection, provider: BillingReadings, body: dict[str, Any], current: sqlite3.Row | None, installation_tz: str) -> dict[str, Any]:
    f: dict[str, Any] = {}
    if "name" in body and body["name"] is not None:
        f["name"] = body["name"].strip()
    if body.get("customer_id") is not None:
        get_customer(conn, body["customer_id"])
        f["customer_id"] = body["customer_id"]
    if body.get("tariff_id") is not None:
        get_tariff(conn, body["tariff_id"])
        f["tariff_id"] = body["tariff_id"]
    if body.get("formula") is not None:
        try:
            comp = formula_from_input(provider, body["formula"])
        except fx.FormulaError as e:
            raise formula_error(e) from None
        f["formula_json"] = fx.dumps(comp.ast)
        f["_meters"] = comp.meter_ids
    for k in ("period_months", "period_anchor_day", "period_anchor_month", "auto_mode", "status"):
        if body.get(k) is not None:
            f[k] = body[k]
    if body.get("first_period_start") is not None:
        f["first_period_start"] = body["first_period_start"].isoformat() if isinstance(body["first_period_start"], dt.date) else body["first_period_start"]
    if body.get("timezone") is not None:
        if not per.valid_zone(body["timezone"]):
            raise _err(422, "validation", "אזור זמן לא מוכר.", fields=["timezone"])
        f["timezone"] = body["timezone"]
    elif current is None:
        f["timezone"] = installation_tz
    return f


def create_account(conn: sqlite3.Connection, provider: BillingReadings, actor_id: str | None, body: dict[str, Any], installation_tz: str) -> str:
    f = _account_fields(conn, provider, body, None, installation_tz)
    for k in ("name", "customer_id", "tariff_id", "formula_json", "period_months", "period_anchor_day", "first_period_start"):
        if k not in f:
            raise _err(422, "validation", "חסר שדה חובה.", fields=[k])
    account_span.refuse_second(conn, KIND.name, None, f)  # CUSTOMER-TURNOVER-2780
    aid = new_id()
    now = now_iso()
    meters = f.pop("_meters")
    conn.execute(
        """INSERT INTO energy_accounts(id, name, customer_id, formula_json, tariff_id, period_months, period_anchor_day, period_anchor_month,
             first_period_start, timezone, auto_mode, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)""",
        (aid, f["name"], f["customer_id"], f["formula_json"], f["tariff_id"], f["period_months"], f["period_anchor_day"], f.get("period_anchor_month", 1),
         f["first_period_start"], f["timezone"], f.get("auto_mode", "draft"), actor_id, now, now),
    )
    _set_account_meters(conn, aid, meters)
    return aid


def _set_account_meters(conn: sqlite3.Connection, aid: str, meters: list[str]) -> None:
    conn.execute("DELETE FROM energy_account_meters WHERE account_id = ?", (aid,))
    conn.executemany("INSERT INTO energy_account_meters(account_id, meter_id) VALUES (?, ?)", [(aid, m) for m in meters])


def update_account(conn: sqlite3.Connection, provider: BillingReadings, aid: str, body: dict[str, Any], installation_tz: str) -> list[str]:
    row = get_account(conn, aid)
    if body["base_revision"] != row["revision"]:
        raise conflict("revision_conflict", "קבוצת המונים השתנתה בינתיים. יש לרענן ולנסות שוב.", current_revision=row["revision"])
    f = _account_fields(conn, provider, body, row, installation_tz)
    meters = f.pop("_meters", None)
    bl.guard_cycle_change(KIND, conn, row, f)  # DATA-RULES-2540 (review D-01): a cycle change never leaves days unbilled
    account_span.refuse_change(conn, KIND.name, row, f)  # CUSTOMER-TURNOVER-2780
    account_span.refuse_second(conn, KIND.name, row, f)
    changed = account_span.edited(conn, KIND.name, row, f, now_utc())
    if f:
        sets = ", ".join(f"{k} = ?" for k in f)
        conn.execute(f"UPDATE energy_accounts SET {sets}, revision = revision + 1, updated_at = ? WHERE id = ?", (*f.values(), now_iso(), aid))
        account_span.moved(conn, KIND.name, row, changed, now_utc())
    if meters is not None:
        _set_account_meters(conn, aid, meters)
    return changed


def delete_account(conn: sqlite3.Connection, aid: str, base_revision: int) -> int:
    row = get_account(conn, aid)
    if base_revision != row["revision"]:
        raise conflict("revision_conflict", "קבוצת המונים השתנתה בינתיים. יש לרענן ולנסות שוב.", current_revision=row["revision"])
    drafts = conn.execute("DELETE FROM energy_bills WHERE account_id = ? AND state = 'draft'", (aid,)).rowcount
    conn.execute("UPDATE energy_accounts SET deleted_at = ?, revision = revision + 1, updated_at = ? WHERE id = ?", (now_iso(), now_iso(), aid))
    conn.execute("DELETE FROM energy_account_meters WHERE account_id = ?", (aid,))
    return drafts


def account_dict(conn: sqlite3.Connection, provider: BillingReadings, row: sqlite3.Row, money: bool) -> dict[str, Any]:
    return account_dicts(conn, provider, [row], money)[0]


def account_dicts(conn: sqlite3.Connection, provider: BillingReadings, rows: Sequence[sqlite3.Row], money: bool) -> list[dict[str, Any]]:
    """The accounts of a list (CUSTOMERS-SPEED-2790): the names of the meters and each tariff are read once for all of them."""
    names, tariffs = meter_names(provider) if rows else {}, {}
    for tid in {r["tariff_id"] for r in rows}:
        prices = conn.execute("SELECT * FROM energy_tariff_versions WHERE tariff_id = ?", (tid,)).fetchall() if money else []
        tariffs[tid] = (conn.execute("SELECT id, name, kind FROM energy_tariffs WHERE id = ?", (tid,)).fetchone(),
                        [px.PriceVersion(r["id"], _date(r["effective_from"]), Decimal(r["price"]), r["price_mode"], bool(r["definition_json"])) for r in prices])
    return [_account_dict(conn, provider, r, money, names, *tariffs[r["tariff_id"]]) for r in rows]


def _account_dict(conn: sqlite3.Connection, provider: BillingReadings, row: sqlite3.Row, money: bool, names: Mapping[str, str], tar: sqlite3.Row | None,
                  prices: list[px.PriceVersion]) -> dict[str, Any]:
    cust = conn.execute("SELECT id, customer_number, name FROM energy_customers WHERE id = ?", (row["customer_id"],)).fetchone()
    tariff: dict[str, Any] = {"id": row["tariff_id"], "name": tar["name"] if tar else "", "kind": tar["kind"] if tar else "fixed"}
    today = per.local_date(now_utc(), row["timezone"])
    if money:
        cur = px.in_force(prices, today)
        tariff.update({"price": str(cur.price) if cur and not cur.definition else None, "price_mode": cur.mode if cur else None})
    c = cycle_of(row)
    nxt = per.period_containing(c, max(today, c.first_start))
    last = conn.execute("SELECT * FROM energy_bills WHERE account_id = ? ORDER BY period_end DESC, revision DESC, created_at DESC LIMIT 1", (row["id"],)).fetchone()
    return {
        "id": row["id"], "name": row["name"],
        "customer": {"id": cust["id"], "customer_number": cust["customer_number"], "name": cust["name"]} if cust else None,
        "formula": formula_api(provider, json.loads(row["formula_json"]), names),
        "tariff": tariff,
        "period_months": row["period_months"], "period_anchor_day": row["period_anchor_day"], "period_anchor_month": row["period_anchor_month"],
        "first_period_start": row["first_period_start"], "timezone": row["timezone"], "auto_mode": row["auto_mode"], "status": row["status"],
        "revision": row["revision"], "created_at": row["created_at"], "updated_at": row["updated_at"],
        "next_period": nxt.as_api() if nxt else None,
        "last_bill": bill_summary(conn, last, money) if last else None,
    }


# ====================================================================== the computation

@dataclass
class Computed:
    snapshot: dict[str, Any]
    kwh: str
    total: str
    end_caps: dict[str, str]
    readings: bill_readings.Readings = field(default_factory=bill_readings.Readings)  # what was unusual in them: whoever keeps or issues this has it
    removals: Sequence[bill_removed.Removal] = ()  # what was taken off in it


# test-only: no product caller; the name is read only by tests: tests/test_bill_ledger_lifecycle_b.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def _prev_bill(conn: sqlite3.Connection, aid: str, start: dt.date) -> sqlite3.Row | None:
    return bl.prev_bill(KIND, conn, aid, start)


def _carried_from(conn: sqlite3.Connection, aid: str, period: per.Period, w_start: dt.datetime) -> dict[str, dt.datetime]:
    return bl.carried_from(KIND, conn, aid, period, w_start)


def _end_caps(conn: sqlite3.Connection, aid: str, period: per.Period, replaces: sqlite3.Row | None, w_end: dt.datetime) -> dict[str, dt.datetime]:
    """A correction of a bill that already has a successor keeps the original's per-meter end points, so the energy the
    successor carried is never billed twice."""
    return bl.end_caps(KIND, conn, aid, period, replaces, w_end)


EDGE_NEEDS_INTERVALS_HE = ("לחישוב החשבון נדרשים נתוני רבע שעה, כי התקופה מתחילה או מסתיימת שלא בחצות (דיווח מאוחר, תיקון או אזור זמן אחר), "
                           "ולתקופה זו נשמרים כבר רק סיכומים יומיים. אפשר להאריך את שמירת נתוני רבע השעה בהגדרות.")


def edge_needs_intervals(mid: str) -> ApiError:
    """CAL-BILL-2580 (CU4-09): a fixed-price (or water) bill window older than the quarter-hour retention whose edge is not a local
    midnight of the site (a carried late report, a correction capped at its successor, an account in another zone): the daily totals
    cannot answer it (`edge_not_day_aligned`). A clear 422 - the automatic pass records the code - never an unhandled 500."""
    return _err(422, "needs_interval_data", EDGE_NEEDS_INTERVALS_HE, meter_id=mid)


# ---------------------------------------------------------------- a bill's notes (I18N-SYSNOTES-2631)

BILL_FAMILIES = ("bill",)  # the catalogue family of a bill's notes (smplwise/sysnote_text.py `bill.*`)
NOTE_KEYS = ("code", "meter_id", "at", "text_he", "text", "staff_only")  # a note in an answer (wire EnergyNote): nothing internal leaves


def bill_note(code: str, text: Msg, **extra: Any) -> dict[str, Any]:
    """One note of a bill's snapshot: `text_he` the Hebrew exactly as before (the bill paper and the PDF print it; the snapshot's hash
    covers it) and, beside it, `text_i18n` - the note's language-neutral form (catalogue key and params, sysnote.pack), so the sealed
    bill can be shown in the reader's language years later without matching texts. Additive (ELECTRICITY_BILL_SNAPSHOT.md 2)."""
    return {"code": code, **extra, "text_he": sysnote.plain(text), "text_i18n": sysnote.pack(text)}


def note_texts(notes: Any, lang: str = DEFAULT_LANG) -> list[dict[str, Any]]:
    """A snapshot's notes for the interface: `code` (and `meter_id` / `at` when the note has them), `text_he` as stored, and `text` - the
    note in `lang` when its `text_i18n` (or, for a bill computed before, the catalogue's `bill` templates) gives exactly the stored
    Hebrew, else the stored Hebrew. A Hebrew reader gets `text == text_he`; `text_i18n` / `text_en` stay inside the snapshot."""
    out: list[dict[str, Any]] = []
    for n in notes if isinstance(notes, list) else []:
        if not isinstance(n, dict):
            continue
        he = n.get("text_he") if isinstance(n.get("text_he"), str) else ""
        item: dict[str, Any] = {"code": str(n.get("code") or ""), "text_he": he}
        for k in ("meter_id", "at"):
            if isinstance(n.get(k), str):
                item[k] = n[k]
        if n.get("staff_only"):
            item["staff_only"] = True
        item["text"] = str.__str__(sysnote.shown(he, n.get("text_i18n"), lang, BILL_FAMILIES) or he)
        out.append(item)
    return out


def pruned_note(mid: str, name: str) -> dict[str, Any]:
    """CAL-BILL-2580 (CU4-04, owner decision a): the bill of a period whose raw readings were pruned (`raw_retention_days`) before it was
    computed or corrected - the opening reading is not known any more, the consumption is the measured quarter-hour data (complete).
    Shared by the electricity and the water bill (the unit is not part of the sentence). `text_en` (stored since CAL-BILL-2580) stays."""
    text = note("bill.readings_pruned", name=name)
    return {**bill_note("readings_pruned", text, meter_id=mid), "text_en": text.render("en")}


def first_reading_note(mid: str, name: str, at: dt.datetime, tz: str) -> dict[str, Any]:
    """The opening reading is the meter's first reading in the system (shared by the electricity and the water bill)."""
    return bill_note("opening_first_reading", note("bill.opening_first_reading", name=name, at=_fmt_local(at, tz)), meter_id=mid, at=_iso(at))


def final_note(last_day: dt.date, until: dt.datetime | None = None, tz: str = "UTC") -> dict[str, Any]:
    """The bill is the last one of its account (both bills); `until`: it ends inside its last day."""
    return bill_note("final_bill", note("bill.final_at", at=_fmt_local(until, tz)) if until else note("bill.final", day=_fmt_date(last_day)))


def hours_of(period: per.Period, w_start: dt.datetime, w_end: dt.datetime, tz: str) -> dict[str, str]:
    """TURNOVER-HOUR-AND-CARD-2800: `from_time` and `to_time` (HH:MM, local) of a bill that begins or ends inside a day (both bills); every other bill
    has neither, and stays as it was."""
    a, b = per.utc_window(period, tz)
    return {name: at.astimezone(per.zone(tz)).strftime("%H:%M") for name, at, midnight in (("from_time", w_start, a), ("to_time", w_end, b)) if at != midnight}


def hour_notes(period: per.Period, w_start: dt.datetime, w_end: dt.datetime, tz: str, final: bool) -> list[dict[str, Any]]:
    """What a bill says about its first and its last instant (both bills): it is the last one, it begins with an hour, a quarter hour was split."""
    hours = hours_of(period, w_start, w_end, tz)
    out = [final_note(period.last_day, w_end if "to_time" in hours else None, tz)] if final else []
    if "from_time" in hours:
        out.append(bill_note("begins_at", note("bill.begins_at", at=_fmt_local(w_start, tz)), at=_iso(w_start)))
    for at in (w_start, w_end):
        if at.timestamp() % QUARTER_S:
            first = at - dt.timedelta(seconds=at.timestamp() % QUARTER_S)
            start, end = (x.astimezone(per.zone(tz)).strftime("%H:%M") for x in (first, first + dt.timedelta(seconds=QUARTER_S)))
            out.append(bill_note("split_by_time", note("bill.split_by_time", at=_fmt_local(at, tz), start=start, end=end), at=_iso(at)))
    return out


def not_reporting_note(mid: str, name: str, known_to: dt.datetime | None, tz: str, final: bool = False, subtracted: bool = False, tell: bool = True) -> dict[str, Any]:
    """The meter has not reported since `known_to` (None: never) - the usage after that is billed in the next bill (both bills). A final
    bill has no next one: it says by which reading the account was closed. `subtracted`: the formula takes the meter off, so what is not known makes
    the bill too high, and it does not say that anything will be billed (BILL-SUBTRACTED-SILENT-2820). `tell`: that is on the bill of the customer as well
    (bill_catch_up.tells_silent); otherwise only the office has it."""
    if subtracted:
        said = note("bill.subtracted_silent", name=name, at=_fmt_local(known_to, tz)) if known_to else note("bill.subtracted_never", name=name)
        return bill_note("meter_not_reporting", said, meter_id=mid, at=_iso(known_to), **({} if tell else {"staff_only": True}))
    if final:
        said = note("bill.final_last_reading", name=name, at=_fmt_local(known_to, tz)) if known_to else note("bill.final_no_reading", name=name)
        return bill_note("meter_not_reporting", said, meter_id=mid, at=_iso(known_to))
    since = note("bill.since", at=_fmt_local(known_to, tz)) if known_to else note("bill.never")
    return bill_note("meter_not_reporting", note("bill.not_reporting", name=name, since=since), meter_id=mid, at=_iso(known_to))


def manual_reading_note(mid: str, name: str, at: dt.datetime, tz: str) -> dict[str, Any]:
    """The bill includes a manual reading of the meter (both bills)."""
    return bill_note("manual_reading", note("bill.manual_reading", name=name, at=_fmt_local(at, tz)), meter_id=mid, at=_iso(at))


def period_split_note(pieces: list[Any]) -> dict[str, Any]:
    """The period was split by a change of price or VAT rate (both bills)."""
    return bill_note("period_split", note("bill.period_split", dates=", ".join(_fmt_date(p.start) for p in pieces[1:])))


def negative_by_gap(provider: BillingReadings, comp: fx.Compiled, names: Mapping[str, str], windows: Mapping[str, MeterWindow], low: Decimal, own: Decimal,
                    spans: Sequence[tuple[dt.datetime, dt.datetime]], tz: str, period: dict[str, str], hours: Mapping[str, str] | None = None, **details: Any) -> ApiError | None:
    """BILL-SUBTRACTED-SILENT-2820: a part of a bill came out negative because a meter did not report for a while, and not because of the formula (both bills): what to say then,
    None when nothing shows it. Nothing is moved and nothing is guessed: the bill is refused as before. `low`: what the part came to, below zero; `own`: the part without what the meters that are taken off
    counted before the period and reported in it; `spans`: the time of the part; `hours`: the name of a band and its season."""
    minus = [mid for mid in comp.meter_ids if comp.coefficients[mid] < 0]
    days = {"start": _fmt_date(_date(period["from"])), "end": _fmt_date(_date(period["to"]))}
    late = [mid for mid in minus if windows[mid].carried_in_wh > 0]
    if late and own >= 0:
        mid = max(late, key=lambda m: -comp.coefficients[m] * windows[m].carried_in_wh)
        since = windows[mid].start.at
        return _err(422, NEGATIVE_BY_GAP, tpl("התוצאה של נוסחת החישוב שלילית בתקופה {start} - {end}. המונה {name} מוחסר בחשבון ודיווח באיחור, ולכן יורד כאן גם מה שהוא מדד לפני התקופה, "
                                              "מאז {since}. כדאי לתקן קודם את החשבון הקודם.", **days, name=names.get(mid, mid), since=_fmt_local(since, tz)),
                    period=period, meter={"id": mid, "name": names.get(mid, mid), "from": _iso(since), "to": None}, **details)
    gaps_fn = getattr(provider, "reporting_gaps", None)
    if gaps_fn is None or comp.evaluate({mid: windows[mid].wh for mid in comp.meter_ids}) < 0:
        return None  # the whole of it is negative: that is the formula
    first, last = min(a for a, _b in spans), max(b for _a, b in spans)
    try:
        scale = getattr(provider, "segments", None)  # the readings are what the counter showed
        used = lambda mid, at, wh: ecb.segment_at(scale(mid), int(at.timestamp())).energy(wh) if scale is not None else wh  # noqa: E731
        gaps = [(abs(comp.coefficients[mid]) * used(mid, g1, wh), mid, g0, g1) for mid in comp.meter_ids for g0, g1, wh in gaps_fn(mid, first, last, TOU_GAP)
                if any(a < g1 and g0 < b for a, b in spans)]
    except Exception:  # noqa: BLE001 - the bill is refused either way
        log.warning("reporting gaps not available for a negative result", exc_info=True)
        return None
    if not gaps or sum(g[0] for g in gaps) < -low:
        return None  # what was divided by time is too little to explain it
    _much, mid, g0, g1 = max(gaps)
    said = {**days, "name": names.get(mid, mid), "since": _fmt_local(g0, tz), "until": _fmt_local(g1, tz)}
    text = (tpl("התוצאה של נוסחת החישוב שלילית ב{band} ({season}) בתקופה {start} - {end}. המונה {name} לא דיווח מ-{since} עד {until}, ומה שהוא מדד אז חולק לפי זמן. "
                "לכן התוצאה לשעות האלה היא הערכה, וייתכן שאין טעות בנוסחה.", **said, **hours) if hours else
            tpl("התוצאה של נוסחת החישוב שלילית בתקופה {start} - {end}. המונה {name} לא דיווח מ-{since} עד {until}, ומה שהוא מדד אז חולק לפי זמן. "
                "לכן התוצאה לימים האלה היא הערכה, וייתכן שאין טעות בנוסחה.", **said))
    return _err(422, NEGATIVE_BY_GAP, text, period=period, meter={"id": mid, "name": names.get(mid, mid), "from": _iso(g0), "to": _iso(g1)}, **details)


def part_of(i: int, comp: fx.Compiled, windows: Mapping[str, MeterWindow]) -> Decimal:
    """The piece `i` of a bill with one price, without what the meters that are taken off counted before the period (`negative_by_gap`)."""
    return comp.evaluate({mid: w.pieces_wh[i] - (w.carried_in_wh if i == 0 and comp.coefficients[mid] < 0 else 0) for mid, w in windows.items()})


def _face(provider: BillingReadings, mid: str, a: Anchor, *, closing: bool = False) -> dict[str, str]:
    """METERS-RATIO-2790: beside a reading of a meter with a transformer ratio, the number that is written on the meter and its ratio. Nothing for
    any other meter: its reading is the number on it, and its bill is as it was."""
    fn = getattr(provider, "face_of", None)
    got = fn(mid, a.read_at or a.at, a.reading_wh, closing=closing and a.read_at is None) if fn is not None else None
    return {} if got is None else {"face_kwh": str(px.r3(_kwh(got[0]))), "ratio": mr.text(got[1])}


def _ratio_notes(provider: BillingReadings, mid: str, name: str, w: MeterWindow, tz: str) -> list[dict[str, Any]]:
    """METERS-RATIO-2790: a corrected ratio that begins inside the period, with the number on the meter that day: the two parts can be checked. Also one
    that begins with the period: the bill before it ended with the same number on the meter and another reading."""
    fn = getattr(provider, "ratios", None)
    out = []
    for s in fn(mid).between(int(w.start.at.timestamp()), int(w.end.at.timestamp())) if fn is not None else ():
        at = dt.datetime.fromtimestamp(s.start, dt.timezone.utc)
        there = getattr(provider.reading_at(mid, at), "value_wh", None)
        face = _face(provider, mid, Anchor(at, None if there is None else Decimal(int(there)), "reading")).get("face_kwh")
        words = {"name": name, "day": _fmt_date(day) if per.local_midnight_utc(day := per.local_date(at, tz), tz) == at else _fmt_local(at, tz), "ratio": mr.text(s.ratio), "before": mr.text(s.before or s.began)}
        out.append(bill_note("ratio_changed", note("bill.ratio_changed", **words) if face is None else note("bill.ratio_changed_face", face=face, **words), meter_id=mid,
                             at=_iso(at)))
    return out


def _swap_notes(provider: BillingReadings, mid: str, name: str, w: MeterWindow, tz: str) -> list[dict[str, Any]]:
    """METERS-RATIO-2790: a meter was replaced inside the period and the two are not read with one ratio, and how much of the quarter hour of the
    replacement each of them counted is not known any more: it was estimated."""
    fn = getattr(provider, "segments", None)
    a, b = int(w.start.at.timestamp()), int(w.end.at.timestamp())
    return [bill_note("swap_estimated", note("bill.swap_estimated", name=name, day=_fmt_date(per.local_date(at, tz))), meter_id=mid, at=_iso(at))
            for at in (dt.datetime.fromtimestamp(s.start, dt.timezone.utc) for s in (fn(mid)[1:] if fn is not None else ())
                       if s.before is not None and s.before.estimated and a < s.start < b)]


def _follows(w: MeterWindow) -> bool:
    """The consumption is the difference of the two readings that the bill prints."""
    return w.start.reading_wh is not None and w.end.reading_wh is not None and w.end.reading_wh - w.start.reading_wh == w.wh


def false_numbers(provider: BillingReadings, mid: str, w: MeterWindow) -> list[Any]:
    """METER-LEVEL-SPEED-2810: the false numbers that touch this bill, after which the counter was back at its level (energy_provider.Back). Not asked when the
    consumption is the difference of the two readings and nothing was taken off: nothing is to be explained then, and that is nearly every bill."""
    return [] if _follows(w) and not w.removed else [b for b in bill_readings.returns(provider, mid, w.start.at) if b.then < w.end.at]


def _is_false(provider: BillingReadings, mid: str, a: Anchor, back: Any) -> bool:
    """The reading that the bill has for the instant `a` is of the false numbers before `back`. In their first minutes it is still the last true one: from
    that to a lower number no line is drawn (energy_counter.reading_between)."""
    if a.reading_wh is None or not back.then < a.at <= back.at:
        return False
    r = provider.reading_at(mid, a.at)
    return r.before_at != back.then or (r.after_wh is not None and r.after_wh >= r.before_wh)


def false_reading_note(provider: BillingReadings, mid: str, name: str, w: MeterWindow, false: Sequence[Any]) -> list[dict[str, Any]]:
    """A reading of the bill is one of these `false_numbers`: it is printed, and the consumption does not follow from it (both bills)."""
    ends = [] if _follows(w) else [end for end, a in (("opening", w.start), ("closing", w.end)) if any(_is_false(provider, mid, a, b) for b in false)]
    return [bill_note("reading_false", note(f"bill.reading_false_{'both' if len(ends) == 2 else ends[0]}", name=name), meter_id=mid)] if ends else []


def _cause(w: MeterWindow, cals: Sequence[Any], manual: Sequence[Any], ratio_notes: Sequence[Mapping[str, Any]], false: Sequence[Any], false_reading: bool) -> str | None:
    """Why the consumption is not the difference of the readings: "corrected", a calibration or a manual reading; "told", a note of its own says why, a ratio that
    changed or false numbers (`false_reading_note`, or what they added too much: METER-LEVEL-MEMORY-2800, also when it was taken off); None, nobody knows. False
    numbers that explain nothing are not told, and beside them a calibration is not named as the cause (the same row)."""
    if false_reading or (false and (w.over or w.removed)) or any(n["at"] != _iso(w.start.at) for n in ratio_notes):
        return "told"
    return "corrected" if not false and (cals or any(eff == "allocation" for _at, _v, eff in manual)) else None


def _opening_notes(mid: str, name: str, w: MeterWindow, start_kind: str, cons: Decimal, tz: str, cause: str | None = None, late: bool = False) -> list[dict[str, Any]]:
    """BILL-start-reading: say where the opening reading of a meter comes from when it is not a plain reading at the period start,
    and say so when the consumption is not simply the end reading minus the opening reading, with the `cause` when there is one (`_cause`). What was
    taken off for a false jump has a note of its own too (removed_notes): beside it only the rest of the difference is said (BILL-REVIEW-FIXES-2800).
    `late`: a note of its own says it (subtracted_opening_note)."""
    out: list[dict[str, Any]] = []
    if start_kind == "pruned":  # CAL-BILL-2580 (CU4-04): the raw readings are gone, the measured quarter-hour data are billed
        out.append(pruned_note(mid, name))
    elif late:
        pass
    elif w.start.reading_wh is None and (w.end.reading_wh is not None or cons != 0):  # a meter with no reading at all has its not-reporting note
        out.append(bill_note("opening_unknown", note("bill.opening_unknown", name=name), meter_id=mid))
    elif start_kind == "first_reading":
        out.append(first_reading_note(mid, name, w.start.at, tz))
    if w.start.reading_wh is not None and w.end.reading_wh is not None and not w.resets and not w.uncounted and cause != "told":
        delta = _kwh(w.end.reading_wh - w.start.reading_wh)
        off = _kwh(sum((wh for _r, wh in w.removed), Decimal(0)))
        rest = abs(px.r2(max(delta - off, Decimal(0)) if off else delta) - px.r2(cons))
        if rest > Decimal("0.01"):
            known = "" if cause else "_unknown"
            text = (note(f"bill.reading_difference_rest{known}", name=name, rest=str(px.s2(rest))) if off else
                    note(f"bill.reading_difference{known}", name=name, usage=str(px.s2(cons)), delta=str(px.s2(delta))))
            out.append(bill_note("reading_difference", text, meter_id=mid))
    return out


def subtracted_opening_note(mid: str, name: str, first: dt.datetime, tz: str, tell: bool) -> dict[str, Any]:
    """BILL-SUBTRACTED-SILENT-2820 (both bills): in place of the notes about the opening reading, which say of a meter that is added that nothing is billed before it."""
    return bill_note("subtracted_opening", note("bill.subtracted_opening", name=name, at=_fmt_local(first, tz)), meter_id=mid, at=_iso(first), **({} if tell else {"staff_only": True}))


def opened_late(provider: BillingReadings, comp: fx.Compiled, windows: Mapping[str, MeterWindow], begin: dt.datetime) -> dict[str, dt.datetime]:
    """`late_openings` of a bill that is computed now (both bills)."""
    return late_openings(provider, begin, ((mid, comp.coefficients[mid] < 0, w.start.at, w.start.reading_wh, w.start.kind) for mid, w in windows.items()))


def reset_notes(mid: str, name: str, w: MeterWindow, tz: str, unit: str, amount: Callable[[int], str], plain: str) -> list[dict[str, Any]]:
    """Every restart, drop and replacement of the counter inside the bill, a restart with what was counted since it and a drop with its size (both
    bills, METER-LEVEL-MEMORY-2800). `plain`: the text when there is no amount."""
    out: list[dict[str, Any]] = []
    for r in w.resets:
        kind, wh = w.reset_wh.get(r, ("", 0))
        text = note(f"bill.{'level_down' if kind == 'level_down' else 'meter_reset_counted'}_{unit}", name=name, at=_fmt_local(r, tz), amount=amount(wh)) if kind else note(plain, name=name, at=_fmt_local(r, tz))
        out.append(bill_note("meter_reset", text, meter_id=mid, at=_iso(r)))
    return out


NEGATIVE_BY_GAP = "formula_negative_gap"  # `formula_negative`, when a gap in the reports of a meter explains it
JUMPS_SHOWN = 5  # one by one up to here, more of them in one sentence: a meter whose limit is too low jumps at every reading


def jump_notes(mid: str, name: str, w: MeterWindow, tz: str, unit: str, amount: Callable[[int], str], caught_up: bill_catch_up.CaughtUp = MappingProxyType({}), tell: bool = True) -> list[dict[str, Any]]:
    """METER-FALSE-READING-2790: every jump of the counter that the bill includes, and every one it does not, with its time and amount (both bills).
    METER-LEVEL-MEMORY-2800: and what is missing if a low number that was dropped was a counter that began again. METER-CATCH-UP-HOLD-2820: `caught_up`, the
    jumps that are the use of days in which the number did not move, each by itself; without `tell` they are for the office only."""
    out: list[dict[str, Any]] = []
    for at, wh in w.jumps:
        if at not in caught_up:
            continue
        stood, named = caught_up[at]
        first, last = (_fmt_date(per.local_date(x, tz)) for x in (stood.start, stood.end - dt.timedelta(seconds=1)))
        # days before the customer came are not named on his bill, and an amount that does not fit is not called a completion: there it stays a jump
        text = note(f"bill.catch_up_{unit}", name=name, start=first, end=last, amount=amount(wh)) if named else note(f"bill.jump_counted_{unit}", name=name, at=_fmt_local(at, tz), amount=amount(wh))
        out.append(bill_note("catch_up" if named else "jump_counted", text, meter_id=mid, at=_iso(at), **({} if tell else {"staff_only": True})))
    for code, found in (("jump_counted", [x for x in w.jumps if x[0] not in caught_up]), ("jump_not_counted", w.uncounted), ("reset_in_doubt", w.in_doubt), ("overcounted", w.over)):
        if len(found) > JUMPS_SHOWN:
            text = note(f"bill.{code}_many_{unit}", name=name, count=len(found), amount=amount(sum(wh for _at, wh in found)), start=_fmt_local(found[0][0], tz), end=_fmt_local(found[-1][0], tz))
            out.append(bill_note(code, text, meter_id=mid, at=_iso(found[0][0])))
        else:
            out += [bill_note(code, note(f"bill.{code}_{unit}", name=name, at=_fmt_local(at, tz), amount=amount(wh)), meter_id=mid, at=_iso(at)) for at, wh in found]
    return out


def subtracted_note(mid: str, name: str, coef: Decimal, said: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """What the notes say was counted too much or not at all is said of the meter; the bill of a meter that is taken off has it the other way round
    (both bills, METER-LEVEL-MEMORY-2800). A completion is neither, and what the customer does not read needs no explanation for him."""
    said = [n for n in said if n["code"] != "catch_up" and not n.get("staff_only")]
    return [bill_note("meter_subtracted", note("bill.meter_subtracted", name=name), meter_id=mid)] if said and coef < 0 else []


def kept_notes(notes: list[dict[str, Any]], most: int) -> list[dict[str, Any]]:
    """The first `most` notes of a bill. What was taken off it is always said, and the last of the others make place for it. What the office alone is told of a meter that is taken
    off is kept beside them, two of a meter at most: bill_catch_up.silent_hidden reads from it what the customer is not to read (BILL-SUBTRACTED-SILENT-2820)."""
    room = most - sum(n["code"] == "jump_removed" for n in notes)
    out = []
    for n in notes:
        if n["code"] != "jump_removed" and not (n.get("staff_only") and n["code"] in ("meter_not_reporting", "subtracted_opening")):
            room -= 1
            if room < 0:
                continue
        out.append(n)
    return out


def final_notes(provider: Any, mid: str, name: str, w: MeterWindow, tz: str, unit: str, amount: Callable[[int], str]) -> list[dict[str, Any]]:
    """METER-REPLACE-REFUSED-READING-2810: the meter was replaced, and what its final reading showed above the last one is not in the bill (both bills)."""
    finals = getattr(provider, "finals_not_counted", None)
    out: list[dict[str, Any]] = []
    for f in finals(mid, w.start.at, w.end.at) if finals is not None else ():
        text = {"name": name, "day": _fmt_date(per.local_date(f.at, tz))}
        if f.wh is None:
            out.append(bill_note("final_not_counted", note("bill.final_above_limit", **text), meter_id=mid, at=_iso(f.at)))
        elif Decimal(n := amount(f.wh)):
            out.append(bill_note("final_not_counted", note(f"bill.{f.kind}_{unit}", **text, amount=n), meter_id=mid, at=_iso(f.at)))
    return out


def removed_notes(kind: bl.BillKind, mid: str, name: str, w: MeterWindow, tz: str) -> list[dict[str, Any]]:
    """BILL-JUMP-REMOVE-2800: what was taken off this bill, and in a jump over midnight of the period, that the rest is in the bill beside it (both bills)."""
    out = []
    for r, wh in w.removed:
        at = bill_removed.at_of(r.jump.at)
        code = f"bill.jump_removed_{'part_' if bill_removed.text(kind, wh) != bill_removed.text(kind, r.amount) else ''}{kind.quantity}"
        out.append(bill_note("jump_removed", note(code, name=name, at=_fmt_local(at, tz), amount=bill_removed.text(kind, wh), jump=bill_removed.text(kind, r.jump.counted)), meter_id=mid, at=_iso(at)))
    return out


def compute(conn: sqlite3.Connection, provider: BillingReadings, account: sqlite3.Row, period: per.Period, *, origin: str = "manual",
            replaces: sqlite3.Row | None = None, bill_id: str | None = None, now: dt.datetime | None = None, final: bool = False, until: dt.datetime | None = None,
            removals: Sequence[bill_removed.Removal] | None = None) -> Computed:
    """The draft snapshot of `account` for `period` (raises ApiError: formula_invalid / formula_negative / tariff_missing /
    vat_missing). Reads only. `final`: the account is about to be closed with this period (CUSTOMER-TURNOVER-2780), `until` an instant inside
    its last day; an account that was closed is known by its own last day. `removals`: what is taken off (BILL-JUMP-REMOVE-2800); None: what the log
    of the bill says."""
    now = now or now_utc()
    final = final or account_span.of(conn, KIND.name, account["id"]).ends_with(period)
    tz = account["timezone"]
    customer = conn.execute("SELECT * FROM energy_customers WHERE id = ?", (bl.customer_of(account, replaces),)).fetchone()
    tariff = conn.execute("SELECT * FROM energy_tariffs WHERE id = ?", (account["tariff_id"],)).fetchone()
    settings = read_settings(conn)
    customer = bl.details_of(account, customer)
    names_all = meter_names(provider)
    try:
        comp = fx.compile_formula(json.loads(account["formula_json"]), known=names_all.keys())
    except fx.FormulaError as e:
        raise formula_error(e) from None
    w_start, w_end = account_span.edges(conn, KIND.name, account, period)
    w_end = until or w_end
    try:
        pieces = px.pieces(period.start, period.end, bl.prices_kept(KIND, conn, account, period, w_end, price_versions(conn, account["tariff_id"])), vat_rates(conn))
    except px.MissingRate as e:
        msg = "אין מחיר בתוקף לתאריך " if e.code == "tariff_missing" else "אין שיעור מע״מ בתוקף לתאריך "
        raise _err(422, e.code, msg + _fmt_date(e.day) + ".", date=e.day.isoformat()) from None
    bounds = [w_start, *(per.local_midnight_utc(p.start, tz) for p in pieces[1:]), w_end]
    carried = _carried_from(conn, account["id"], period, w_start)
    caps = _end_caps(conn, account["id"], period, replaces, w_end)
    tell_silent = bill_catch_up.tells_silent(KIND, conn)
    catch_up, first = bill_catch_up.choice(KIND, conn), bill_removed.first(KIND, conn, account["id"], period.start)
    if removals is None:
        removals = bill_removed.of(KIND, conn, account["id"], period, bill_id, replaces, provider)
    taken = bill_removed.elsewhere(KIND, conn, account["id"], bill_id, replaces["id"] if replaces is not None else None)
    windows: dict[str, MeterWindow] = {}
    lines: list[px.Line] = []
    tou_part: TouPart | None = None
    kinds = {p.price.definition is not None for p in pieces}
    if kinds == {True}:
        tou_part = compute_tou(conn, provider, period, (w_start, w_end), pieces, comp, carried, caps, tz, names_all, removals, final)
        windows, lines = tou_part.windows, tou_part.lines
    elif len(kinds) > 1:
        raise _err(422, "tariff_kind_mixed", "בתקופה יש גם מחיר קבוע וגם תעריף לפי שעות. יש לתקן את גרסאות התעריף.")
    else:
        for mid in comp.meter_ids:
            try:
                windows[mid] = meter_window(provider, mid, bounds, carried.get(mid), caps.get(mid), removals=removals, next_goes_on=not final)
            except ValueError:
                raise edge_needs_intervals(mid) from None  # CAL-BILL-2580 (CU4-09): a clear 422, never an unhandled 500
        # lines: the formula per piece
        for i, piece in enumerate(pieces):
            values = {mid: windows[mid].pieces_wh[i] for mid in comp.meter_ids}
            kwh_exact = _kwh(comp.evaluate(values))
            if px.r2(kwh_exact) < 0:
                found = negative_by_gap(provider, comp, names_all, windows, comp.evaluate(values), part_of(i, comp, windows), [(bounds[i], bounds[i + 1])], tz,
                                        {"from": piece.start.isoformat(), "to": (piece.end - dt.timedelta(days=1)).isoformat()}, kwh=str(px.r2(kwh_exact)))
                if found is not None:
                    raise found
                raise _err(422, "formula_negative", "התוצאה של נוסחת החישוב שלילית בתקופה " + _fmt_date(piece.start) + " - " + _fmt_date(piece.end - dt.timedelta(days=1)) + ". יש לתקן את הנוסחה או את המונים.",
                           period={"from": piece.start.isoformat(), "to": (piece.end - dt.timedelta(days=1)).isoformat()}, kwh=str(px.r2(kwh_exact)))
            lines.append(px.line(piece, kwh_exact))
    totals = px.totals(lines)
    # meters and notes
    notes: list[dict[str, Any]] = hour_notes(period, w_start, w_end, tz, final)
    meters_out: list[dict[str, Any]] = []
    opened = opened_late(provider, comp, windows, w_start)
    for mid in fx.listed(comp, names_all):
        held = is_held(provider, mid)
        stale = stale_after(conn, mid, held)
        w = windows[mid]
        name = names_all.get(mid, mid)
        cons = _kwh(w.wh)
        coef = comp.coefficients[mid]
        last_report = provider.last_report_at(mid)
        known_to = data_until(provider, mid)  # EL6: a manual reading after the last report extends what is known (and billed)
        if known_to is None or (last_report is not None and last_report > known_to and not held):
            known_to = last_report
        manual_fn = getattr(provider, "manual_readings", None)
        manual = manual_fn(mid, w.start.at, w_end + dt.timedelta(seconds=1)) if manual_fn is not None else []
        cal_fn = getattr(provider, "calibrations", None)
        cals = cal_fn(mid, w.start.at, w_end) if cal_fn is not None else []
        start_kind = w.start.kind
        if start_kind in ("reading", "first_reading") and any(at == w.start.at and eff == "allocation" for at, _v, eff in manual):
            start_kind = "manual"  # BILL-start-reading: the opening reading was typed by an administrator (audited manual reading)
        entry: dict[str, Any] = {
            "meter_id": mid, "name": name, "coefficient": fx._dec_str(coef),
            "start": {"at": _iso(w.start.at), "reading_kwh": str(px.r3(_kwh(w.start.reading_wh))) if w.start.reading_wh is not None else None, "kind": start_kind,
                      **_face(provider, mid, w.start)},
            "end": {"at": _iso(w.end.at), "reading_kwh": str(px.r3(_kwh(w.end.reading_wh))) if w.end.reading_wh is not None else None, "kind": w.end.kind,
                    **_face(provider, mid, w.end, closing=True)},
            "consumption_kwh": px.s2(cons), "contribution_kwh": px.s2(cons * coef), "carried_in_kwh": px.s2(_kwh(w.carried_in_wh)),
            "resets": [{"at": _iso(r)} for r in w.resets],
            "last_report_at": _iso(last_report),
            "reported_to_end": bool(known_to is not None and known_to >= w_end - stale),
        }
        if cals:
            entry["calibrations"] = [{"from": s.effective_date, "factor": str(s.factor), "offset_kwh": str(px.r3(_kwh(Decimal(s.offset_wh))))} for s in cals]
        if manual:
            entry["manual_readings"] = [{"at": _iso(at), "reading_kwh": str(px.r3(_kwh(Decimal(v)))), "effect": eff} for at, v, eff in manual[:12]]
        if w.removed:
            entry["removed"] = bill_removed.sealed(KIND, w.removed)
        meters_out.append(entry)
        ratio_notes = _ratio_notes(provider, mid, name, w, tz)
        false = false_numbers(provider, mid, w)
        false_reading = false_reading_note(provider, mid, name, w, false)
        notes.extend(_opening_notes(mid, name, w, start_kind, cons, tz, _cause(w, cals, manual, ratio_notes, false, bool(false_reading)), mid in opened))
        if mid in opened:
            notes.append(subtracted_opening_note(mid, name, opened[mid], tz, tell_silent))
        notes.extend(false_reading)
        notes.extend(ratio_notes)
        notes.extend(_swap_notes(provider, mid, name, w, tz))
        if known_to is None or known_to < w_end - stale:
            notes.append(not_reporting_note(mid, name, known_to, tz, final, coef < 0, tell_silent))
            if coef >= 0 and bill_part_measured.left_off(provider, mid, known_to, w_end):
                entry["stopped"] = True  # ELEC-PART-MEASURED-HOLD-2830; one that is taken off waits for a reason of its own (`meter_silent`)
        for s in cals:
            day = _fmt_date(dt.date.fromisoformat(s.effective_date)) if s.effective_date else ""
            notes.append(bill_note("meter_calibrated", note("bill.calibrated", name=name, day=day, factor=str(s.factor)), meter_id=mid))
        if any(eff == "allocation" for _a, _v, eff in manual):
            at = next(a for a, _v, eff in manual if eff == "allocation")
            notes.append(manual_reading_note(mid, name, at, tz))
        late = []
        if w.carried_in_wh > 0:
            late.append(bill_note("carried_in", note("bill.carried_in_kwh", amount=str(px.s2(_kwh(w.carried_in_wh))), name=name), meter_id=mid))
        bill_removed.tell_over(KIND, provider, w, w_start, taken)
        steps = [*late, *reset_notes(mid, name, w, tz, "kwh", lambda wh: str(px.s2(_kwh(Decimal(wh)))), "bill.meter_reset"),
                 *jump_notes(mid, name, w, tz, "kwh", lambda wh: str(px.s2(_kwh(Decimal(wh)))), bill_catch_up.found(provider, mid, w.jumps, w.start.at, w.end.at, first, catch_up.tell), catch_up.tell),
                 *final_notes(provider, mid, name, w, tz, "kwh", lambda wh: str(px.s2(_kwh(Decimal(wh)))))]
        notes += [*steps, *subtracted_note(mid, name, coef, steps)]
        notes.extend(removed_notes(KIND, mid, name, w, tz))
        for g0, g1 in w.long_gaps:
            notes.append(bill_note("allocated_by_time", note("bill.allocated_by_time", name=name, start=_fmt_local(g0, tz), end=_fmt_local(g1, tz)), meter_id=mid))
    if len(pieces) > 1:
        notes.append(period_split_note(pieces))
    if tou_part is not None:
        notes.extend(tou_part.notes)
    terms = settings["payment_terms"]
    today_local = per.local_date(now, tz)
    names = {mid: names_all.get(mid, mid) for mid in comp.meter_ids}
    if replaces is not None:
        history = json.loads(replaces["snapshot_json"]).get("history")
        if history:  # a new paper: whatever the first one told of somebody else is not told again
            history = {**account_span.told(conn, KIND.name, account, customer["id"]).chart(history),
                       "current": {"from": period.start.isoformat(), "to": period.last_day.isoformat(), "kwh": totals["kwh"]}}
    else:
        history = None
    if history is None:
        his = {**account, "customer_id": customer["id"]}
        history = compute_history(conn, provider, his, period, comp, totals["kwh"], account_span.told(conn, KIND.name, his, customer["id"]))
    biz = dict(settings["business"])
    biz["logo"] = settings["logo"]
    before = bl.paid_before(KIND, conn, replaces, totals["total"], settings["paid_correction_to_pay"])
    said = bl.sentence(before.get("paid_before"))  # what is sealed into this bill, not the setting: without a difference it asks for nothing
    if said:  # first, so that it is never the one that has no place left
        notes.insert(0, bill_note("paid_before", said[0], text_in=said[1]))
    off = bill_credit.expected(KIND, conn, settings, customer["id"], totals["total"], replaces)
    snapshot = {
        "schema": SCHEMA,
        "doc": {"title_he": "חשבון סופי לצריכת חשמל ודרישת תשלום" if final else "חשבון צריכת חשמל ודרישת תשלום", "subtitle_he": "אינו חשבונית מס", "is_tax_invoice": False},
        "bill": {
            "id": bill_id, "number": None, "revision": (replaces["revision"] + 1) if replaces is not None else 1,
            "replaces": {"bill_id": replaces["id"], "number": replaces["number"]} if replaces is not None else None,
            "state": "draft", "origin": origin, "issue_date": None, "due_date": None,
            "expected_due_date": px.due_date(today_local, terms).isoformat(), "payment_terms": terms,
            "issued_at": None, "issued_by": None,
        },
        "period": {"from": period.start.isoformat(), "to": period.last_day.isoformat(), "end_exclusive": period.end.isoformat(), "days": period.days,
                   "timezone": tz, "start_utc": _iso(w_start), "end_utc": _iso(w_end), **hours_of(period, w_start, w_end, tz)},
        "business": biz,
        "customer": {"id": customer["id"], "customer_number": customer["customer_number"], "name": customer["name"],
                     **{k: customer[k] for k in ("address", "phone", "email", "tax_id")}},
        "account": {"id": account["id"], "name": account["name"], "tariff": {"id": tariff["id"], "name": tariff["name"], "kind": "tou" if tou_part is not None else "fixed"},
                    "formula": {"ast": comp.ast, "text": fx.to_text(comp.ast, names), "sentence_he": fx.sentence_he(comp.ast, names)}},
        "meters": meters_out,
        "lines": [ln.as_dict() for ln in lines],
        "totals": totals,
        "notes": kept_notes(notes, MAX_SNAPSHOT_NOTES),
        "history": history,
        "rounding": {"rule": "half_up", "kwh_places": 2, "unit_price_places": 4, "money_places": 2, "order": "per_line_then_sum", "vat": "per_line"},
        "meta": {"engine": ENGINE, "software_version": __version__, "computed_at": _iso(now)},
        **how_to_pay.for_paper(settings, off["credit"]["to_pay"] if off else totals["total"], bool(before) and not said), **before, **off,
    }
    if tou_part is not None:
        snapshot["tou"] = tou_part.snapshot
        snapshot["meta"]["tou_engine"] = tou.ENGINE
    return Computed(snapshot, totals["kwh"], totals["total"], {k: _iso(v) or "" for k, v in caps.items()}, bill_readings.read(KIND, provider, snapshot, elsewhere=taken, first=first, hold_catch_up=catch_up.hold), removals)


# ---------------------------------------------------------------- EL5: time-of-use

MAX_SNAPSHOT_NOTES = 40  # kept_notes; the PDF refuses a snapshot with more than services/bill_pdf_model.MAX_NOTES
TOU_GAP = dt.timedelta(hours=2)  # a reporting gap this long whose energy was spread over more than one band gets a note
TOU_GAP_NOTES = 6


@dataclass
class TouPart:
    windows: dict[str, MeterWindow]
    lines: list[px.Line]
    notes: list[dict[str, Any]]
    snapshot: dict[str, Any]


def compute_tou(conn: sqlite3.Connection, provider: BillingReadings, period: per.Period, window: tuple[dt.datetime, dt.datetime], pieces: list[px.Piece], comp: fx.Compiled,
                carried: dict[str, dt.datetime], caps: dict[str, dt.datetime], tz: str, names_all: dict[str, str],
                removals: Sequence[bill_removed.Removal], final: bool = False) -> TouPart:
    """Time-of-use lines of one bill (docs/architecture/ELECTRICITY_TOU.md section 5).

    1. The window [local midnight of the start, local midnight of the end), or up to the hour of a turnover, is classified into segments (energy_tou.segments):
       price piece x local date x season x day type x band, by the local wall-clock time of every UTC quarter hour.
    2. Per meter the readings store answers the energy of every segment (allocation by time, additive) - the same
       meter_window as a fixed bill, with the segment starts as bounds. Energy carried from the previous bill (a late report)
       is split the same way over its own time and priced by its band with the first piece's prices.
    3. Groups (piece, season, band): the linear account formula is applied to the meters' group energy -> one line each,
       kWh rounded half-up to 2 places, priced with that season's band price under the version's VAT mode (energy_pricing.line).
    Totals stay the sums of the rounded lines; a daily table per band is informational."""
    z = per.zone(tz)
    cal = ecal.calendar_of(conn)
    starts = [p.start for p in pieces]

    def piece_of(day: dt.date) -> int:
        return max(0, min(bisect.bisect_right(starts, day) - 1, len(pieces) - 1))

    def definition_of(i: int) -> tou.Definition:
        return pieces[i].price.definition

    w_start, w_end = window
    segs = tou.segments(w_start, w_end, z, piece_of, definition_of, cal.kind)
    bounds = [s.start for s in segs] + [segs[-1].end]
    windows: dict[str, MeterWindow] = {}
    carried_segs: dict[str, list[tou.Segment]] = {}
    for mid in comp.meter_ids:
        cf = carried.get(mid)
        cs = tou.segments(cf, w_start, z, lambda _d: 0, definition_of, cal.kind) if cf is not None and cf < w_start else []
        carried_segs[mid] = cs
        try:
            windows[mid] = meter_window(provider, mid, bounds, cf, caps.get(mid), carried_bounds=[s.start for s in cs] + [cs[-1].end] if cs else None, removals=removals,
                                        next_goes_on=not final)
        except ValueError:
            raise _err(422, "tou_needs_interval_data", "לחישוב לפי שעות (תעו״ז) נדרשים נתוני רבע שעה, ולתקופה זו הם כבר לא נשמרים. "
                       "אפשר להפיק את החשבון בתעריף קבוע או להאריך את שמירת נתוני רבע השעה בהגדרות.", meter_id=mid) from None
    # groups (piece, season, band)
    zero = {m: Decimal(0) for m in comp.meter_ids}
    groups: dict[tuple[int, str, str], dict[str, Any]] = {}

    def group(key: tuple[int, str, str], at: dt.datetime) -> dict[str, Any]:
        g = groups.get(key)
        if g is None:
            g = groups[key] = {"wh": dict(zero), "late": dict(zero), "seconds": 0, "first": at}
        elif at < g["first"]:
            g["first"] = at
        return g

    days: dict[dt.date, dict[str, Any]] = {}
    for i, s in enumerate(segs):
        g = group((s.piece, s.season, s.band), s.start)
        g["seconds"] += s.seconds
        day = days.setdefault(s.date, {"season": s.season, "day_type": s.day_type, "piece": s.piece, "bands": {}})
        dwh = day["bands"].setdefault(s.band, dict(zero))
        for mid in comp.meter_ids:
            wh = windows[mid].pieces_wh[i]
            g["wh"][mid] += wh
            dwh[mid] += wh
    for mid, cs in carried_segs.items():
        cp = windows[mid].carried_pieces_wh or []
        for j, s in enumerate(cs):
            if j < len(cp):
                g = group((0, s.season, s.band), s.start)
                g["wh"][mid] += cp[j]
                if comp.coefficients[mid] < 0:
                    g["late"][mid] += cp[j]
    # lines, in time order of the season inside each piece, bands in the definition's order
    order = sorted(groups, key=lambda k: (k[0], min(g["first"] for kk, g in groups.items() if kk[0] == k[0] and kk[1] == k[1]), definition_of(k[0]).band_index(k[2])))
    lines: list[px.Line] = []
    for key in order:
        pi, season, band = key
        piece, d, g = pieces[pi], definition_of(pi), groups[key]
        kwh_exact = _kwh(comp.evaluate(g["wh"]))
        if px.r2(kwh_exact) < 0:
            found = negative_by_gap(provider, comp, names_all, windows, comp.evaluate(g["wh"]), comp.evaluate({mid: wh - g["late"][mid] for mid, wh in g["wh"].items()}),
                                    [(s.start, s.end) for s in segs if (s.piece, s.season, s.band) == key] or [window], tz,
                                    {"from": piece.start.isoformat(), "to": (piece.end - dt.timedelta(days=1)).isoformat()},
                                    {"band": d.band_name(band), "season": d.season_name(season)}, kwh=str(px.r2(kwh_exact)), season=season, band=band)
            if found is not None:
                raise found
            raise _err(422, "formula_negative", f"התוצאה של נוסחת החישוב שלילית ב{d.band_name(band)} ({d.season_name(season)}) בתקופה "
                       + _fmt_date(piece.start) + " - " + _fmt_date(piece.end - dt.timedelta(days=1)) + ". יש לתקן את הנוסחה או את המונים.",
                       period={"from": piece.start.isoformat(), "to": (piece.end - dt.timedelta(days=1)).isoformat()}, kwh=str(px.r2(kwh_exact)),
                       season=season, band=band)
        tags = {"season": {"id": season, "name_he": d.season_name(season), **_en(d.season_name_en(season))},
                "band": {"id": band, "name_he": d.band_name(band), **_en(d.band_name_en(band))},
                "hours": str(px.r2(Decimal(g["seconds"]) / Decimal(3600)))}
        lines.append(px.line(piece, kwh_exact, d.price(season, band), tags))
    # the daily table (informational: carried energy is not inside it; each value rounded on its own)
    daily = []
    for day in sorted(days):
        info = days[day]
        d = definition_of(info["piece"])
        bands_out = []
        exact_total = Decimal(0)
        for bid in sorted(info["bands"], key=d.band_index):
            k = _kwh(comp.evaluate(info["bands"][bid]))
            exact_total += k
            bands_out.append({"band": bid, "kwh": px.s2(k)})
        entry = cal.entry(day)
        daily.append({"date": day.isoformat(), "season": info["season"], "day_type": info["day_type"], "bands": bands_out, "kwh": px.s2(exact_total),
                      "special": {"kind": entry.kind, "name_he": entry.name_he} if entry is not None and entry.kind != "regular" else None})
    # per band over the whole bill (sums of the rounded lines)
    by_band: dict[str, dict[str, Any]] = {}
    for ln in lines:
        b = ln.tou["band"] if ln.tou else {"id": "", "name_he": ""}
        e = by_band.setdefault(b["id"], {"band": b, "kwh": Decimal("0.00"), "amount_ex_vat": Decimal("0.00"), "total": Decimal("0.00"), "hours": Decimal("0.00")})
        e["kwh"] += ln.kwh
        e["amount_ex_vat"] += ln.amount_ex_vat
        e["total"] += ln.total
        e["hours"] += Decimal(ln.tou["hours"]) if ln.tou else Decimal(0)
    first_def = definition_of(0)
    by_band_out = [{"band": v["band"], "kwh": str(v["kwh"]), "amount_ex_vat": str(v["amount_ex_vat"]), "total": str(v["total"]), "hours": str(v["hours"])}
                   for _k, v in sorted(by_band.items(), key=lambda kv: first_def.band_index(kv[0]))]
    # notes
    notes: list[dict[str, Any]] = []
    first_day = min([period.start] + [cs[0].date for cs in carried_segs.values() if cs])
    special = [s for s in cal.between(first_day, period.end) if s.kind != "regular"]
    if special:
        # a day's own name is data (the calendar's Hebrew name); a day without one is named by its kind (= ecal.KIND_HE, a catalogue word)
        items = notes_join(", ", [cat(_fmt_date(s.date), " ", s.name_he or note(f"bill.day_kind.{s.kind}")) for s in special[:12]])
        text = (note("bill.tou_special_days_more", items=items, count=len(special) - 12) if len(special) > 12
                else note("bill.tou_special_days", items=items))
        notes.append(bill_note("tou_special_days", text))
    gaps_fn = getattr(provider, "reporting_gaps", None)
    gap_notes = 0
    if gaps_fn is not None:
        for mid in comp.meter_ids:
            name = names_all.get(mid, mid)
            try:
                gaps = gaps_fn(mid, w_start, w_end, TOU_GAP)
            except Exception:  # noqa: BLE001 - a note is best effort, never a reason to fail the bill
                log.warning("reporting gaps not available for %s", mid, exc_info=True)
                continue
            for g0, g1, _wh in gaps:
                a, b = max(g0, w_start), min(g1, w_end)
                if len({s.band for s in segs if s.end > a and s.start < b}) < 2:
                    continue
                if gap_notes < TOU_GAP_NOTES:
                    notes.append(bill_note("tou_spread_gap", note("bill.tou_spread_gap", name=name, start=_fmt_local(g0, tz), end=_fmt_local(g1, tz)), meter_id=mid))
                gap_notes += 1
    if gap_notes > TOU_GAP_NOTES:
        notes.append(bill_note("tou_spread_gap_more", note("bill.tou_spread_gap_more", count=gap_notes - TOU_GAP_NOTES)))
    # what the snapshot keeps to reproduce the bill without live tables
    versions, seen = [], set()
    names: dict[str, dict[str, str]] = {"seasons": {}, "day_types": {}, "bands": {}}
    names_en: dict[str, dict[str, str]] = {"seasons": {}, "day_types": {}, "bands": {}}
    for p in pieces:
        if p.price.id not in seen:
            seen.add(p.price.id)
            dd: tou.Definition = p.price.definition
            versions.append({"tariff_version_id": p.price.id, "effective_from": p.price.effective_from.isoformat(), "price_mode": p.price.mode,
                             "definition": dd.raw, "definition_sha256": dd.sha256()})
            for key, items in (("seasons", dd.seasons), ("day_types", dd.day_types), ("bands", dd.bands)):
                for it in items:
                    names[key].setdefault(it.id, it.name_he)
            for key, en in tou.names_en(dd.raw).items():
                for iid, name in en.items():
                    names_en[key].setdefault(iid, name)
    snap = {
        "engine": tou.ENGINE,
        "classification": "local_wall_clock_quarter_hour",
        "names": names,
        **({"names_en": names_en} if any(names_en.values()) else {}),  # CR-BE-SMALL-2440: English names, when the tariff has them
        "versions": versions,
        "special_days": [s.as_api() for s in cal.between(first_day, period.end)],
        "calendar": {"generator": cal.generator},
        "by_band": by_band_out,
        "daily": daily,
    }
    return TouPart(windows, lines, notes, snap)


def period_kwh(conn: sqlite3.Connection, provider: BillingReadings, account: sqlite3.Row, p: per.Period, comp: fx.Compiled,
               sealed: dict[tuple[str, str], sqlite3.Row] | None = None, window: tuple[dt.datetime, dt.datetime] | None = None,
               removals: Sequence[bill_removed.Removal] | None = None) -> dict[str, Any]:
    """kWh of the account in one period: from an issued bill of exactly that period when there is one, else from the readings
    store (raw readings / quarter-hour buckets / daily totals, allocated by time) with the account formula. Missing data stays
    null - never invented; partial coverage is 'partial'. `sealed`: the sealed bills already read for a list of periods
    (bill_ledger.period_bills, code review 04:F26); without it the one period is looked up. `window`: exactly these instants, and no bill is
    asked (the hours between two customers). `removals`: the false jumps that the issued bills took off, already read for a list of periods; without
    it they are looked up. The readings still have them (BILL-REVIEW-FIXES-2800)."""
    if sealed is not None:
        row = sealed.get((p.start.isoformat(), p.end.isoformat()))
    else:
        row = conn.execute(
            "SELECT kwh FROM energy_bills WHERE account_id = ? AND period_start = ? AND period_end = ? AND state IN ('issued','sent','paid') ORDER BY revision DESC LIMIT 1",
            (account["id"], p.start.isoformat(), p.end.isoformat()),
        ).fetchone()
    base = {"from": p.start.isoformat(), "to": p.last_day.isoformat()}
    if row and row["kwh"] is not None and window is None:
        return {**base, "kwh": row["kwh"], "status": "measured", "source": "bill"}
    a, b = window or account_span.edges(conn, KIND.name, account, p)
    if removals is None:
        removals = bill_removed.standing(KIND, conn, account["id"], p, provider)
    total = Decimal(0)
    complete = True
    got = 0
    for mid, coef in comp.coefficients.items():
        try:
            c = between(provider, mid, a, b)
        except ValueError:  # e.g. edges not day-aligned beyond the quarter-hour retention: no data, never a guess
            continue
        if getattr(c, "wh", None) is None or getattr(c, "coverage", "none") == "none":
            continue
        got += 1
        total += coef * bill_removed.without(removals, mid, int(c.wh), a, b)
        complete = complete and c.coverage == "full"
    if got == 0 or got < len(comp.coefficients):
        return {**base, "kwh": None, "status": "missing", "source": None}
    kwh = px.r2(_kwh(total))
    if kwh < 0:
        return {**base, "kwh": None, "status": "missing", "source": None}
    return {**base, "kwh": str(kwh), "status": "measured" if complete else "partial", "source": "readings"}


def compute_history(conn: sqlite3.Connection, provider: BillingReadings, account: Mapping[str, Any], period: per.Period, comp: fx.Compiled, current_kwh: str | None,
                    told: account_span.Told) -> dict[str, Any]:
    """Owner round 3: up to 12 previous periods and the same period last year - from issued bills of the account when one
    covers exactly that period, else from the readings store's long-term totals; missing data stays null (never invented).
    `told`: what of the past is of the account's customer."""
    try:
        cycle = cycle_of(account)
    except (TypeError, ValueError):
        cycle = None
    span = account_span.own(conn, KIND.name, account)  # CUSTOMER-TURNOVER-2780: the same meter counted for somebody else before
    wanted = told.clip(span.clip(per.previous_like(period, cycle, HISTORY_PERIODS)))
    ly_period = per.same_period_last_year(period)
    sealed, _shown, issued = bl.period_bills(KIND, conn, account["id"], [*wanted, ly_period])  # one read for the 13 periods (04:F26)
    off = bill_removed.of_issued(conn, issued, provider)
    previous = [period_kwh(conn, provider, account, p, comp, sealed, removals=off) for p in wanted]
    # trim leading entries that have no data at all (before the account / the meters existed)
    while previous and previous[0]["kwh"] is None:
        previous.pop(0)
    tell_year = span.covers(ly_period) and told.shows(ly_period.start.isoformat(), ly_period.last_day.isoformat())
    last_year = period_kwh(conn, provider, account, ly_period, comp, sealed, removals=off) if tell_year else {"kwh": None}
    return {"current": {"from": period.start.isoformat(), "to": period.last_day.isoformat(), "kwh": current_kwh},
            "previous": previous, "same_period_last_year": last_year if last_year["kwh"] is not None else None}


def account_history(conn: sqlite3.Connection, provider: BillingReadings, account: sqlite3.Row, past: int, money: bool, now: dt.datetime | None = None) -> dict[str, Any]:
    """Owner round 6: consumption per billing period for the account page, also for periods WITHOUT a bill (computed from the
    readings with the account formula), oldest first, ending with the latest ended period; plus the chart comparison (previous
    periods and the same period last year) of that latest period. Periods before any data are trimmed; gaps stay null."""
    now = now or now_utc()
    cycle = cycle_of(account)
    today = per.local_date(now, account["timezone"])
    ref = per.period_containing(cycle, max(today, cycle.first_start))
    out: dict[str, Any] = {"periods": [], "comparison": None}
    if ref is None:
        return out
    names_all = meter_names(provider)
    try:
        comp = fx.compile_formula(json.loads(account["formula_json"]), known=names_all.keys())
    except (fx.FormulaError, ValueError):
        return out
    rows: list[dict[str, Any]] = []
    ended = [p for p in per.previous_like(ref, cycle, past) if p.end <= today]  # only ended periods
    told = account_span.told_office(conn, KIND.name, account)
    ended = told.clip(account_span.own(conn, KIND.name, account).clip(ended))  # CUSTOMER-TURNOVER-2780
    sealed, shown, issued = bl.period_bills(KIND, conn, account["id"], ended)  # one read of the account's bills, not two per period (04:F26)
    off = bill_removed.of_issued(conn, issued, provider)
    fixed = bl.after_payment(KIND, conn, shown.values()) if money else set()  # the payments behind the corrected bills once, not per period
    for p in ended:
        entry = period_kwh(conn, provider, account, p, comp, sealed, removals=off)
        b = shown.get((p.start.isoformat(), p.end.isoformat()))
        entry["bill"] = bill_summary(conn, b, money, fixed) if b is not None else None
        rows.append(entry)
    while rows and rows[0]["kwh"] is None and rows[0]["bill"] is None:
        rows.pop(0)
    out["periods"] = rows
    if rows:
        latest = per.Period(_date(rows[-1]["from"]), _date(rows[-1]["to"]) + dt.timedelta(days=1))
        out["comparison"] = compute_history(conn, provider, account, latest, comp, rows[-1]["kwh"], told)
    return out


# ====================================================================== bills: rows and serialisation

def get_bill(conn: sqlite3.Connection, bid: str) -> sqlite3.Row:
    return bl.get_bill(KIND, conn, bid)


def bill_actions(row: sqlite3.Row) -> list[str]:
    s = row["state"]
    if s == "draft":
        return ["recalculate", "delete", "issue", "pdf"]
    if s == "issued":
        return ["sent", "paid", "correct", "void", "pdf"]
    if s == "sent":
        return ["paid", "correct", "void", "pdf"]
    if s == "paid":
        return ["correct", "pdf"]
    return ["pdf"]


def bill_summary(conn: sqlite3.Connection, row: sqlite3.Row, money: bool = True, fixed: set[str] | None = None) -> dict[str, Any]:
    """`fixed`: what `bl.after_payment` said of a whole list of bills at once; None asks for this one."""
    acc = conn.execute("SELECT name FROM energy_accounts WHERE id = ?", (row["account_id"],)).fetchone()
    snap_c = json.loads(row["snapshot_json"]).get("customer") or {}
    out = {
        "id": row["id"], "account_id": row["account_id"], "account_name": acc["name"] if acc else "",
        "customer": {"id": row["customer_id"], "customer_number": snap_c.get("customer_number"), "name": snap_c.get("name")},
        "number": row["number"], "revision": row["revision"], "state": row["state"], "origin": row["origin"],
        "period": {"from": row["period_start"], "to": (_date(row["period_end"]) - dt.timedelta(days=1)).isoformat()},
        "issue_date": row["issue_date"], "due_date": row["due_date"], "kwh": row["kwh"],
        "replaces_bill_id": row["replaces_bill_id"], "replaced_by_bill_id": row["replaced_by_bill_id"],
        "row_version": row["row_version"], "created_at": row["created_at"], "updated_at": row["updated_at"],
    }
    if money:
        out["total"] = row["total"]
        out.update(before_issue.waiting(KIND, conn, row))
        if row["id"] in (bl.after_payment(KIND, conn, [row]) if fixed is None else fixed):
            out["after_payment"] = True
    return out


def pdf_engine_name() -> str | None:
    from . import energy_billing_pdf as pdfseam

    st = pdfseam.engine_status() or {}
    return st.get("last_render_engine") or st.get("active")


def pdf_event(conn: sqlite3.Connection, bid: str, action: str, actor: Any | None, details: dict[str, Any] | None = None) -> None:
    _event(conn, bid, action, actor, details)


def pdf_state(conn: sqlite3.Connection, row: sqlite3.Row) -> dict[str, Any]:
    """Owner round 6: is the PDF of this bill there, producible, failed, or impossible in this build.
    stored = the PDF of an issued bill is saved; ready = produced on request; failed = the last attempt failed (with the code);
    unavailable = no PDF engine works on this installation."""
    from . import energy_billing_pdf as pdfseam

    engine = pdf_engine_name()
    out: dict[str, Any] = {"state": "ready", "error_code": None, "failed_at": None, "engine": engine}
    if row["pdf_path"]:
        out["state"] = "stored"
        return out
    last = conn.execute("SELECT at, action, details_json FROM energy_bill_events WHERE bill_id = ? AND action IN ('pdf', 'pdf_failed') "
                        "ORDER BY at DESC, rowid DESC LIMIT 1", (row["id"],)).fetchone()
    if not pdfseam.available():
        out.update(state="unavailable", error_code="pdf_unavailable")
    elif last is not None and last["action"] == "pdf_failed":
        try:
            code = (json.loads(last["details_json"] or "{}") or {}).get("code")
        except ValueError:
            code = None
        out.update(state="failed", error_code=code or "pdf_render_failed", failed_at=last["at"])
    return out


def bill_dict(conn: sqlite3.Connection, row: sqlite3.Row, lang: str = DEFAULT_LANG) -> dict[str, Any]:
    """A bill for the API: its sealed `snapshot` exactly as stored (its hash is `snapshot_sha256`) and, outside it, `notes` - the
    snapshot's notes in the reader's language `lang` (I18N-SYSNOTES-2631, note_texts)."""
    out = bill_summary(conn, row)
    snapshot = json.loads(row["snapshot_json"])
    out.update({
        "snapshot": snapshot,
        "notes": note_texts(snapshot.get("notes"), lang),
        "snapshot_sha256": row["snapshot_sha256"],
        "sent": {"at": row["sent_at"], "how": row["sent_how"], "note": row["sent_note"]} if row["sent_at"] else None,
        "paid": {"at": row["paid_at"], "reference": row["paid_ref"]} if row["paid_at"] else None,
        "void": {"at": row["voided_at"], "reason": row["void_reason"]} if row["state"] == "void" else None,
        "actions": bill_actions(row),
        "pdf": pdf_state(conn, row),
        **bill_payments.of(KIND, conn, row, snapshot), **bl.about_customer(KIND, conn, row),
    })
    return out


def _event(conn: sqlite3.Connection, bid: str, action: str, actor: Any | None, details: dict[str, Any] | None = None) -> None:
    bl.event(KIND, conn, bid, action, actor, details)


def _audit(conn: sqlite3.Connection, actor: Any | None, action: str, rtype: str, rid: str, request_id: str | None = None, details: dict[str, Any] | None = None) -> None:
    audit(conn, actor=actor, action=action, decision="allowed", resource_type=rtype, resource_id=rid, request_id=request_id, details=details)


# ====================================================================== bills: create / recalculate / delete

def resolve_period(account: sqlite3.Row, period: dict[str, Any] | None, now: dt.datetime) -> per.Period:
    c = cycle_of(account)
    if period is None:
        ended = per.regular_periods(c, per.local_date(now, account["timezone"]))
        if not ended:
            raise _err(422, "period_invalid", "עוד לא הסתיימה תקופה שאפשר להפיק עליה חשבון לקבוצת המונים הזו.")
        return ended[-1]
    start, last = period["from"], period["to"]
    p = per.Period(start, last + dt.timedelta(days=1))
    try:
        per.validate_adhoc(p.start, p.end)
    except ValueError:
        raise _err(422, "period_invalid", "התקופה אינה תקינה (תאריך סיום לפני ההתחלה או ארוכה משנה).") from None
    if p.start < c.first_start:
        raise _err(422, "period_invalid", "התקופה מתחילה לפני היום הראשון של קבוצת המונים.")
    return p


def _overlapping(conn: sqlite3.Connection, aid: str, p: per.Period, exclude: tuple[str, ...] = ()) -> sqlite3.Row | None:
    return bl.overlapping(KIND, conn, aid, p, exclude)


def _overlap_error(r: sqlite3.Row) -> ApiError:
    return bl.overlap_error(r)


def insert_draft(conn: sqlite3.Connection, account: sqlite3.Row, p: per.Period, comp: Computed, *, actor: Any | None, origin: str,
                 request_id: str | None, client_request_id: str | None, replaces: sqlite3.Row | None = None) -> str:
    """The write half of "create a draft" (inside the caller's write transaction; the computation was done before)."""
    return bl.insert_draft(KIND, conn, account, p, comp, actor=actor, origin=origin, request_id=request_id, client_request_id=client_request_id,
                           replaces=replaces)


def by_create_request(conn: sqlite3.Connection, client_request_id: str) -> sqlite3.Row | None:
    return bl.by_create_request(KIND, conn, client_request_id)


def store_recalculated(conn: sqlite3.Connection, bill: sqlite3.Row, comp: Computed, actor: Any | None, request_id: str | None, row_version: int) -> None:
    bl.store_recalculated(KIND, conn, bill, comp, actor, request_id, row_version)


def delete_draft(conn: sqlite3.Connection, bid: str, row_version: int, actor: Any, request_id: str | None) -> None:
    bl.delete_draft(KIND, conn, bid, row_version, actor, request_id)


# ====================================================================== numbering and issue

def number_for(conn: sqlite3.Connection, bill: sqlite3.Row, customer_number: str) -> tuple[str, str, int]:
    """(number, base, seq) - YYYY-MM-CCCC[/S][-R]; month = month of the period's LAST day (owner round 2)."""
    return bl.number_for(KIND, conn, bill, customer_number)


def seal(conn: sqlite3.Connection, bill: sqlite3.Row, comp: Computed, *, actor: Any | None, issue_date: dt.date, request_id: str | None,
         client_request_id: str | None, found: before_issue.Found, seen: str | None = None, reason: str | None = None) -> None:
    """Issue a draft inside the caller's write transaction: overlap check, number, sealed snapshot + hash, the original of a
    correction cancelled. `comp` is the fresh computation the caller made before taking the write lock."""
    bl.seal(KIND, conn, bill, comp, actor=actor, issue_date=issue_date, request_id=request_id, client_request_id=client_request_id,
            clock=lambda: now_utc(), found=found, seen=seen, reason=reason)


# ====================================================================== lifecycle marks

def mark_sent(conn: sqlite3.Connection, bid: str, at: str, how: str, note: str, actor: Any, request_id: str | None, row_version: int | None = None) -> None:
    bl.mark_sent(KIND, conn, bid, at, how, note, actor, request_id, row_version)


def mark_paid(conn: sqlite3.Connection, bid: str, at: str, reference: str, actor: Any, request_id: str | None, row_version: int | None = None,
              amount: str | None = None, client_request_id: str | None = None) -> None:
    bill_payments.pay(KIND, conn, bid, amount, at, reference, actor, request_id, row_version, client_request_id)


def void_bill(conn: sqlite3.Connection, bid: str, reason: str, actor: Any, request_id: str | None, row_version: int | None = None) -> None:
    bl.void_bill(KIND, conn, bid, reason, actor, request_id, row_version)


def open_correction(conn: sqlite3.Connection, bid: str) -> sqlite3.Row | None:
    return bl.open_correction(KIND, conn, bid)


def check_correctable(conn: sqlite3.Connection, row: sqlite3.Row) -> None:
    bl.check_correctable(KIND, conn, row)


# ====================================================================== automatic generation (owner round 2)

AutoOutcome = bl.AutoOutcome  # created / issued / failed / skipped of one pass (shared with water)


def _draft_ready(conn: sqlite3.Connection, bid: str, start: dt.date, end: dt.date, waits: str | None) -> None:
    """ELECBILL77: a draft is waiting for review - told once, in the pass's transaction (never for an auto-issued bill)."""
    from . import energy_notify

    energy_notify.draft_ready(conn, bid, start, end, waits)


def _bills_failed(db: Database) -> None:
    from . import energy_notify

    energy_notify.bills_failed(db, KIND, energy_notify.FAILED_SOURCE)


def _days_not_billed(db: Database, provider: Any, now: dt.datetime) -> None:
    from . import energy_notify

    energy_notify.days_not_billed(db, KIND, energy_notify.DAYS_SOURCE, provider, now)


def auto_generate(db: Database, provider: BillingReadings | None = None, now: dt.datetime | None = None, settings: Any = None) -> AutoOutcome:
    """`auto_round` without a pause."""
    return bill_rounds.whole(auto_round(db, provider, now, settings))


def auto_round(db: Database, provider: BillingReadings | None = None, now: dt.datetime | None = None, settings: Any = None) -> Generator[None, None, AutoOutcome]:
    """One pass of the automatic generation (services/bill_ledger.auto_round). Idempotent: the (account, period) run row is written in
    the same transaction as the draft, and the write re-checks it, so a second process, a double tick or a restart in the middle never
    makes a second bill. The computation runs before the write lock. The names below are looked up when the pass calls them (test seams)."""
    fixed = provider
    now = now or now_utc()
    return bl.auto_round(KIND, db, now, bl.AutoHooks(
        log=log,
        read_settings=lambda c: read_settings(c),
        provider=lambda c: fixed or get_provider(c, settings),
        compute=lambda c, prov, acc, p, at: compute(c, prov, acc, p, origin="auto", now=at),
        insert_draft=lambda *a, **k: insert_draft(*a, **k),
        seal=lambda *a, **k: seal(*a, **k),
        get_bill=lambda c, bid: get_bill(c, bid),
        max_per_account=AUTO_MAX_PER_ACCOUNT,
        retry=AUTO_RETRY,
        draft_ready=lambda c, bid, start, end, waits: _draft_ready(c, bid, start, end, waits),
        hold_climb=lambda c: read_settings(c)["auto"]["hold_climb"],
        bills_failed=lambda d: _bills_failed(d),
        days_not_billed=lambda d: _days_not_billed(d, lambda c: fixed or get_provider(c, settings), now),
        hold_part=lambda c, snapshot: bool(bill_part_measured.meters(snapshot)) and read_settings(c)["part_measured"]["hold"],
    ))


_LAST_AUTO: dict[str, float] = {}
AUTO_EVERY_S = 300


_LAST_RETENTION: dict[str, float] = {}
RETENTION_EVERY_S = 3600


def _int_setting(conn: sqlite3.Connection, key: str, default: int, lo: int, hi: int) -> int:
    """A retention key of the energy settings registry (validated and defaulted there)."""
    try:
        v = int(es.value(conn, key))
    except (KeyError, TypeError, ValueError):
        v = default
    return min(max(v, lo), hi)


def retention(db: Database, data_dir: Path | None, now: dt.datetime | None = None) -> dict[str, int]:
    """Drafts older than `energy.draft_retention_days` (30) and bills whose period ended more than
    `energy.bill_retention_years` (7) ago are deleted with their events and stored PDFs (keys owned by the meters branch's
    settings registry; read here with their defaults). The ledger of used numbers and the automatic-run rows stay, so a
    number is never reused and an old period is never generated again."""
    return bl.retention(KIND, db, now or now_utc(), data_dir)


def janitor(db: Database, settings: Any = None) -> AutoOutcome | None:
    """The janitor step (main.janitor_tick, every 30 s): the automatic generation at most every 5 minutes, retention hourly.
    A long round is done in parts, a part in every pass (services/bill_rounds.py)."""
    import time

    key = str(getattr(db, "path", ""))
    if time.monotonic() - _LAST_RETENTION.get(key, -1e9) >= RETENTION_EVERY_S:
        _LAST_RETENTION[key] = time.monotonic()
        retention(db, getattr(settings, "data_dir", None))
    if not bill_rounds.running(KIND.name, key):
        if time.monotonic() - _LAST_AUTO.get(key, -1e9) < AUTO_EVERY_S:
            return None
        _LAST_AUTO[key] = time.monotonic()
        bill_rounds.begin(KIND.name, key, auto_round(db, settings=settings))
    return bill_rounds.turn(KIND.name, key)


# ====================================================================== PDF storage

def pdf_rel_path(row: sqlite3.Row) -> str:
    year = (row["issue_date"] or row["created_at"])[:4]
    return f"energy/bills/{year}/{row['id']}.pdf"


def b64(data: bytes) -> str:  # pragma: no cover - helper for tools
    return base64.b64encode(data).decode("ascii")


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    _LAST_AUTO.clear()
    _LAST_RETENTION.clear()


register_reset(__name__, ("_LAST_AUTO", "_LAST_RETENTION"), _reset_for_tests)  # SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
