"""TENANTS-CORE-2690: the closed vocabularies and field rules of units and resident cards (CR-TENANTS-2690 section 5.1, 7.1). No database.

The phone normaliser is this package's own (the gate modules import this file; they must not pull the tickets package in)."""
from __future__ import annotations

import re
import unicodedata
from typing import Any
from urllib.parse import urlsplit

MODULE_KEY = "tenants.enabled"

# TENANTS-UNIT-KIND-PARKING-2740: `parking` (one parking space) joined the kinds; the units table checks the same list (migration 0257)
UNIT_KINDS: tuple[str, ...] = ("apartment", "shop", "office", "storage", "parking", "vacant")
CARD_ROLES: tuple[str, ...] = ("owner", "tenant", "committee", "committee_chair", "committee_treasurer", "business", "other")
COMMITTEE_ROLES: frozenset[str] = frozenset({"committee", "committee_chair", "committee_treasurer"})
CONSENT: tuple[str, ...] = ("unknown", "yes", "no")
CONSENT_VIA: tuple[str, ...] = ("app", "management", "import", "inbound")
LANGS: tuple[str, ...] = ("he", "en")
SITE_KINDS: tuple[str, ...] = ("residential", "commercial", "mixed")

# CR section 7.1: every permission of the module. No existing built-in role holds one (tests/test_tenants_core_2690.py).
PERMISSIONS: tuple[str, ...] = (
    "tenants.view", "tenants.manage", "tenants.structure", "tenants.phones", "tenants.file", "tenants.file.export", "tenants.reveal",
    "tenants.messages.send", "tenants.messages.urgent", "tenants.receipts", "tenants.inbox", "tenants.inbox.committee",
    "tenants.payments.view", "tenants.payments.manage", "tenants.committee", "tenants.configure",
    # TENANTS-COMMITTEE-SCREEN-2740 (CR-TENANTS-1B-2740 section 4.1; 16 -> 19): committee mode of phase 1B. `manage` enables, suspends and
    # ends a card's membership and approves a phone for committee mode (the management, the system administrator); `expose` shows a
    # schedule value to the committee (the system administrator only); `approve` decides a committee change that waits (the management,
    # the system administrator). No committee role holds one; `expose` and `approve` also need the schedule permissions (row SCHEDULES).
    "tenants.committee.manage", "tenants.committee.expose", "tenants.committee.approve",
)
VIEW = "tenants.view"
MANAGE = "tenants.manage"
STRUCTURE = "tenants.structure"
PHONES = "tenants.phones"
FILE = "tenants.file"
REVEAL = "tenants.reveal"
COMMITTEE = "tenants.committee"
PAYMENTS_VIEW = "tenants.payments.view"
MESSAGES_SEND = "tenants.messages.send"
CONFIGURE = "tenants.configure"
COMMITTEE_MANAGE = "tenants.committee.manage"
COMMITTEE_EXPOSE = "tenants.committee.expose"
COMMITTEE_APPROVE = "tenants.committee.approve"
SYSTEM_CONFIGURE = "system.configure"

# TENANTS-DEMO-2730: the fictional block of demo mode. 1-202-555-0100 .. 0199 is the North American range reserved for fiction (never
# assigned to a subscriber), so a demo resident can never be a real person and no message to one can ever reach a real phone. A demo
# accepts no other number (store._demo_phone_guard); the demo seed uses only this block (demo_seed._phone).
TEST_PHONE_PREFIX = "1202555"
TEST_PHONE_LEN = 11

LABEL_MAX = 40
NAME_MAX = 80
ENTRANCE_MAX = 20
NOTE_MAX = 1000
DEFAULT_COUNTRY = "972"
_PHONE_SEP = re.compile(r"[\s\-.()‎‏]")
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class FieldInvalid(ValueError):
    """A field value that breaks its rule: `field` and a short `code` for the 422 answer."""

    def __init__(self, field: str, code: str):
        super().__init__(f"{field}:{code}")
        self.field = field
        self.code = code


_LINE_BREAKS = re.compile(r"[\r\n\t\v\f\x85\u2028\u2029]")


def clean_text(value: Any, field: str, *, max_len: int, required: bool = False, multiline: bool = False) -> str:
    """Plain text: controls and bidi marks removed, spaces folded and trimmed; `required` refuses an empty value. A line break is kept
    only in a `multiline` field (the note); in every other field (a name, a unit label, an entrance, a search) a line break or a tab
    becomes a space - those values reach message templates, exports and printed lists, where a line break changes the meaning."""
    if not isinstance(value, str):
        raise FieldInvalid(field, "type")
    if multiline:
        value = value.replace("\r\n", "\n").replace("\r", "\n")
    else:
        value = _LINE_BREAKS.sub(" ", value)
    text = "".join(ch for ch in value if unicodedata.category(ch) not in ("Cc", "Cf") or (multiline and ch == "\n"))
    text = re.sub(r"[ \t]+", " ", text).strip()
    if required and not text:
        raise FieldInvalid(field, "required")
    if len(text) > max_len:
        raise FieldInvalid(field, "too_long")
    return text


_HOST = re.compile(r"^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")


def https_link(text: str) -> bool:
    """A link that may be shown to residents: one https address of a named host. ASCII only (a foreign-script host in its punycode form), no
    spaces, quotes or backslash, no user-info before the host (a look-alike such as https://bank.example@other.example), a host name with a
    dot, an optional port."""
    if not text.startswith("https://") or not text.isascii() or re.search(r"[\s<>\"'`\\]", text):
        return False
    try:
        parts = urlsplit(text)
        port = parts.port
    except ValueError:
        return False
    host = parts.hostname or ""
    return parts.scheme == "https" and "@" not in parts.netloc and _HOST.match(host) is not None and parts.netloc.lower() in (host, f"{host}:{port}")


def choice(value: Any, field: str, allowed: tuple[str, ...]) -> str:
    if value not in allowed:
        raise FieldInvalid(field, "choice")
    return value


def date_or_none(value: Any, field: str) -> str | None:
    """An optional calendar date `YYYY-MM-DD` (the site's local date; no instant)."""
    if value is None or value == "":
        return None
    if not isinstance(value, str) or not _DATE.match(value):
        raise FieldInvalid(field, "date")
    return value


def normalise_phone(raw: Any) -> str:
    """International digits (8-15, country code included, no '+'), or '' for an empty value. Accepts what people type: spaces, dashes,
    dots, parentheses, a leading '+' or '00', a local number with a leading 0 (the default country), the trunk 0 kept after 972."""
    if raw is None:
        return ""
    if not isinstance(raw, str):
        raise FieldInvalid("phone", "type")
    s = _PHONE_SEP.sub("", raw.strip())
    if not s:
        return ""
    if s.startswith("+"):
        s = s[1:]
    elif s.startswith("00"):
        s = s[2:]
    elif s.startswith("0"):
        s = DEFAULT_COUNTRY + s[1:]
    if s.startswith(DEFAULT_COUNTRY + "0") and len(s) in (12, 13):
        s = DEFAULT_COUNTRY + s[len(DEFAULT_COUNTRY) + 1:]
    if not s.isascii() or not s.isdigit() or not 8 <= len(s) <= 15 or s.startswith("0"):
        raise FieldInvalid("phone", "format")
    return s


def is_test_phone(digits: str | None) -> bool:
    """True for a normalised number of the fictional block (`TEST_PHONE_PREFIX` + 01xx)."""
    d = digits or ""
    return len(d) == TEST_PHONE_LEN and d.startswith(TEST_PHONE_PREFIX) and d[len(TEST_PHONE_PREFIX):][:2] == "01" and d.isdigit()


def mask_phone(digits: str | None) -> str | None:
    """`••••••67`: a fixed width and the last two digits only (a list never carries more - CR section 8.1)."""
    d = digits or ""
    return "•" * 6 + d[-2:] if len(d) >= 4 else None


def tail2(digits: str | None) -> str:
    """`··67`: how a changed number is written into the activity log (CR section 5.1: its last two digits)."""
    d = digits or ""
    return "··" + d[-2:] if d else ""


def display_phone(digits: str | None) -> str | None:
    """050-123-4567 for an Israeli mobile number, '+<digits>' otherwise."""
    if not digits:
        return None
    if digits.startswith("972") and len(digits) == 12:
        local = "0" + digits[3:]
        return f"{local[:3]}-{local[3:6]}-{local[6:]}"
    return "+" + digits
