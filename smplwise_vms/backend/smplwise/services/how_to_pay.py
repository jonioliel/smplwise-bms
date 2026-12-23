"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md): how a resident pays his electricity and water bills, as the office wrote it - one
section of the billing settings (services/energy_billing.py), for the whole installation. It is today's text and no part of a bill: never
sealed, never printed, and sent only beside a bill that is to pay (services/resident_bills.detail)."""
from __future__ import annotations

from collections.abc import Mapping
from typing import Any
from urllib.parse import urlsplit

from ..errors import field_error
from ..i18n import register, t
from .tenants.model import FieldInvalid, clean_text, https_link

LIMITS = {"text": 500, "payee": 100, "bank": 60, "branch": 20, "account": 40, "link": 200, "phone": 40}
DEFAULT: dict[str, Any] = {**dict.fromkeys(LIMITS, ""), "updated_at": None, "updated_by": None}
TAIL = 3  # digits of an account number that the log tells, of one twice as long at least

register("how_to_pay", {
    "too_long": ("הטקסט ארוך מדי.", "The text is too long."),
    "https_link": ("הקישור צריך להיות כתובת https מלאה, בלי רווחים ובלי שם משתמש וסיסמה.",
                   "The link must be one full https address, without spaces and without a user name and a password."),
})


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


def logged(before: Mapping[str, Any], after: Mapping[str, Any]) -> dict[str, Any] | None:
    """What the audit log says of a change: which fields, and of an account number and a link enough to see that it is another one. None when
    nothing was changed."""
    fields = [k for k in LIMITS if before[k] != after[k]]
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
