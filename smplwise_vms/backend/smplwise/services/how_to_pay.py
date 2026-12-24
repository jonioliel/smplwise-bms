"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md): how a resident pays his electricity and water bills, as the office wrote it - one
section of the billing settings (services/energy_billing.py), for the whole installation. A resident is sent it beside a bill that is to pay
(services/resident_bills.detail).

BILL-PAPER-HOW-TO-PAY-2800: unless the setting `pay_on_paper` is off, a bill carries it as it was on the day it was issued (`for_paper`): sealed into
its snapshot as `how_to_pay` and printed. A bill that has none was issued before, without the setting, or with nothing to pay.

RESIDENT-BANK-AS-PRINTED-2810: what a resident is sent is what was printed on that bill, also after the settings changed; of a bill that has none it
is today's (`on_bill`).

PAY-DETAILS-CONFIRM-2800: a change of where to pay (`WHERE`: the bank account, the payment link, and the free words, in which an account number
can stand too) is saved only with a confirmation of exactly that change, unless the setting `pay_confirm` (`CONFIRMS`) says that it is only logged.

BILL-NOTE-OK-2810: the fixed note at the foot of a bill (`NOTE`, `business.footer_note`) is free text on the same paper, and takes the same."""
from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping
from decimal import Decimal
from typing import Any
from urllib.parse import urlsplit

from ..errors import conflict, field_error
from ..i18n import register, t
from .tenants.model import FieldInvalid, clean_text, https_link

LIMITS = {"text": 500, "payee": 100, "bank": 60, "branch": 20, "account": 40, "link": 200, "phone": 40}
DEFAULT: dict[str, Any] = {**dict.fromkeys(LIMITS, ""), "updated_at": None, "updated_by": None}
WHERE = ("payee", "bank", "branch", "account", "link", "text")  # all but the telephone, in the order of the form
NOTE = "footer_note"  # of the business section
CONFIRMS = ("ask", "ask_and_tell", "log")  # asked (the default); asked, and the main administrator is told; only logged
TAIL = 3  # digits of an account number that the log tells, of one twice as long at least

register("how_to_pay", {
    "too_long": ("הטקסט ארוך מדי.", "The text is too long."),
    "https_link": ("הקישור צריך להיות כתובת https מלאה, בלי רווחים ובלי שם משתמש וסיסמה.",
                   "The link must be one full https address, without spaces and without a user name and a password."),
    "needs_confirm": ("שינוי של פרטי התשלום צריך אישור.", "A change of the payment details needs a confirmation."),
})


def stored(section: Any) -> dict[str, Any]:
    """The section as it is used: what is no text (an archive that was changed by hand) is nothing, and can be written again."""
    texts = {k: v for k, v in section.items() if k in DEFAULT and isinstance(v, str)} if isinstance(section, Mapping) else {}
    return {**DEFAULT, **texts}


def changed(now: Mapping[str, Any], patch: Mapping[str, Any], by: str, at: str) -> dict[str, Any]:
    """The section after `patch` (the fields that were sent; the others stay). Who and when are written only when a field is another one."""
    out = {**now, **{name: _clean(name, value) for name, value in patch.items()}}
    return {**out, "updated_at": at, "updated_by": by} if any(out[k] != now[k] for k in LIMITS) else dict(now)


def _clean(name: str, value: Any) -> str:
    code = "https_link"
    try:
        out = clean_text(value, name, max_len=LIMITS[name], multiline=name == "text")
    except FieldInvalid:
        code = "too_long"
    else:
        if name != "link" or not out or https_link(out):
            return out
    message = t(f"how_to_pay.{code}")
    raise field_error(message, problems=[{"field": f"how_to_pay.{name}", "code": code, "message": message}])


def confirms(value: Any) -> str:
    """The setting as it is used: a value nobody here wrote (an archive that was changed by hand) is the question."""
    return value if isinstance(value, str) and value in CONFIRMS else CONFIRMS[0]


def words(settings: Mapping[str, Any]) -> dict[str, str]:
    """Of the whole billing settings: the texts of how to pay, and the fixed note of the bills. The ends of lines and the spaces around the note
    are no change of it."""
    note = str(settings["business"][NOTE]).replace("\r\n", "\n").replace("\r", "\n").strip()
    return {**{k: settings["how_to_pay"][k] for k in LIMITS}, NOTE: note}


def moved(before: Mapping[str, str], after: Mapping[str, str]) -> list[dict[str, str]]:
    """The changes of where to pay between two `words`, old and new."""
    return [{"field": k, "from": before[k], "to": after[k]} for k in (*WHERE, NOTE) if before[k] != after[k]]


def must_confirm(before: Mapping[str, str], after: Mapping[str, str], said: str | None) -> None:
    """409 with the changes, unless `said` is the confirmation of these very changes: of another number, or of the same one after somebody else
    changed the old one, it is no confirmation."""
    changes = moved(before, after)
    confirm = hashlib.sha256(json.dumps(changes, sort_keys=True).encode("ascii")).hexdigest()[:32]
    if changes and said != confirm:
        raise conflict("pay_details_need_confirm", t("how_to_pay.needs_confirm"), changes=changes, confirm=confirm)


def logged(before: Mapping[str, str], after: Mapping[str, str]) -> dict[str, Any] | None:
    """What the audit log says of a change between two `words`: which fields, and of an account number and a link enough to see that it is another
    one. None when nothing was changed."""
    fields = [k for k in before if before[k] != after[k]]
    if not fields:
        return None
    parts = {"account": _tail, "link": lambda link: urlsplit(link).hostname or ""}
    return {"fields": fields, **{k: {"from": told_as(before[k]), "to": told_as(after[k])} for k, told_as in parts.items() if k in fields}}


def _tail(account: str) -> str:
    return "···" + (account[-TAIL:] if len(account) >= 2 * TAIL else "") if account else ""


def told(section: Mapping[str, Any]) -> dict[str, str] | None:
    """What a resident is sent; None while nobody wrote anything. A link that would be refused today (settings that came in with an archive)
    is left out."""
    out = {k: str(section[k] or "") for k in LIMITS}
    if out["link"] and not https_link(out["link"]):
        out["link"] = ""
    return out if any(out.values()) else None


def on_bill(snapshot: Mapping[str, Any], settings: Mapping[str, Any]) -> dict[str, str] | None:
    """What a resident is told beside this bill: what was printed on it, whole (an empty field there is not filled from today's), or today's when
    nothing was."""
    return told(stored(snapshot.get("how_to_pay"))) or told(settings["how_to_pay"])


def for_paper(settings: Mapping[str, Any], total: str, paid_before: bool) -> dict[str, dict[str, str]]:
    """What a bill that is computed now carries: `{"how_to_pay": ...}`, or nothing. `paid_before`: it corrects a bill that was paid and, by the
    setting `paid_correction_to_pay`, does not ask for the money again (as the residents' page)."""
    said = told(settings["how_to_pay"]) if settings["pay_on_paper"] and not paid_before and Decimal(total) > 0 else None
    return {"how_to_pay": said} if said else {}
