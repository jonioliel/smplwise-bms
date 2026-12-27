"""TENANTS-CORE-2690: the settings of Tenant Relations (CR-TENANTS-2690 section 6; owner rule D-8: nearly everything is a setting).

* The document `tenants.settings` (JSON in the `settings` table, the pattern of the tickets settings document): `{"revision": n,
  "values": {key: value}, "buildings": {building id: {key: value}}}`. Keys are dotted (`pairing.phones_per_unit`); a stored value that
  no longer validates, or a key this version does not know, reads as the default (fail safe; an unknown key is kept as stored).
* The switches are separate settings rows: `tenants.enabled` (the module, OFF on every installation until an administrator turns it
  on), `tenants.gate.enabled`, `tenants.gate.prefix`, `tenants.gate.browser`. The `tenants.gate.*` rows describe THIS installation's
  exposure and are never exported or restored (services/tenants/backup_lists.py); the document and `tenants.enabled` travel.
* Who changes what: `mgmt` keys need `tenants.configure` (at the installation for the installation value, on the building for its
  override); `sys` keys and every switch need `system.configure` at the installation. The router decides; this module only knows the
  owner of each key.
* The residents' page prefix (`tenants.gate.prefix`) is refused when it is saved if it is a reserved name (the gate's own words and
  every name the tickets listener keeps for the same address) or the tickets listener's own prefix: the gate would answer nothing
  there (`SettingsInvalid` codes `reserved` / `tickets`, each with its own text).
* Per-building override (owner question 4, recommendation adopted): only the keys marked `per_building`; `effective(conn, key,
  building)` answers the override when there is one, else the installation value.

Every change is audited by the router with "from -> to" per key. Pending owner confirmation (CR section 18 question 3): X = 4 phone
numbers per apartment, Y = 2 devices per number, the oldest device released at the limit - all three are settings here."""
from __future__ import annotations

import copy
import json
import re
import sqlite3
from dataclasses import dataclass, field, replace
from typing import Any, Callable

from ...db import get_setting
from ..tickets import public_prefix as tickets_public_prefix
from . import gate_limits
from .model import SITE_KINDS

SETTING_KEY = "tenants.settings"
SWITCH_KEYS: dict[str, str] = {"enabled": "tenants.enabled", "gate_enabled": "tenants.gate.enabled", "gate_prefix": "tenants.gate.prefix",
                               "gate_browser": "tenants.gate.browser"}
SWITCH_DEFAULTS: dict[str, Any] = {"enabled": False, "gate_enabled": False, "gate_prefix": "home", "gate_browser": True}
GATE_PREFIX_RE = re.compile(r"^[a-z][a-z0-9-]{1,19}$")
# the gate's own words and every name the tickets listener keeps for the same address (`healthz`, `arx`, `admin`, `hassio`, ...): the
# gate never claims such a prefix (gate_app.RESERVED_PREFIXES), so saving one is refused, as is the tickets prefix itself (`plan`)
GATE_PREFIX_RESERVED = frozenset({"api", "assets", "static", "b", "t", "r", "ws", "www", "auth", "login"}) | tickets_public_prefix.RESERVED


class SettingsInvalid(ValueError):
    def __init__(self, key: str, code: str):
        super().__init__(f"{key}:{code}")
        self.key = key
        self.code = code


@dataclass(frozen=True)
class Spec:
    default: Any
    kind: str  # int | bool | choice | text
    who: str  # mgmt | sys
    per_building: bool = False
    choices: tuple[str, ...] = ()
    lo: int | None = None
    hi: int | None = None
    zero_ok: bool = False  # an int that also takes 0 (= off / never / none) outside its range
    max_len: int = 0
    check: Callable[[Any], Any] | None = field(default=None, compare=False)

    def clean(self, key: str, value: Any) -> Any:
        if self.kind == "bool":
            if not isinstance(value, bool):
                raise SettingsInvalid(key, "boolean")
            return value
        if self.kind == "int":
            if isinstance(value, bool) or not isinstance(value, int):
                raise SettingsInvalid(key, "integer")
            if self.zero_ok and value == 0:
                return 0
            if (self.lo is not None and value < self.lo) or (self.hi is not None and value > self.hi):
                raise SettingsInvalid(key, "range")
            return value
        if self.kind == "choice":
            if value not in self.choices:
                raise SettingsInvalid(key, "choice")
            return value
        if self.kind == "text":
            if not isinstance(value, str):
                raise SettingsInvalid(key, "type")
            if self.check is not None:  # a text with its own shape (an address): judged as written, never silently cleaned
                return self.check(key, value.strip(), self.max_len)
            text = re.sub(r"[\x00-\x1f\x7f‎‏‪-‮]", "", value).strip()
            if len(text) > self.max_len or "{" in text or "}" in text:
                raise SettingsInvalid(key, "invalid")
            return text
        raise SettingsInvalid(key, "kind")


# TENANTS-PRIVACY-NOTICE-LINK-2730: an address a person is sent to - https only, plain ASCII, a host (no user name, no spaces, no bidi marks),
# at most `max_len` characters. '' is "none". The residents' page and the printed sheet show it as written.
NOTICE_URL_RE = re.compile(r"^https://[A-Za-z0-9][A-Za-z0-9.-]*(?::[0-9]{1,5})?(?:[/?#][\x21-\x7e]*)?$")
NOTICE_URL_BAD = re.compile(r"[<>\"'`{}\\^|]")
NOTICE_URL_MAX = 200


def _https_url(key: str, text: str, max_len: int) -> str:
    if text and (len(text) > max_len or not NOTICE_URL_RE.match(text) or NOTICE_URL_BAD.search(text)):
        raise SettingsInvalid(key, "invalid")
    return text


def _int(default: int, lo: int, hi: int, who: str = "mgmt", per_building: bool = False, zero_ok: bool = False) -> Spec:
    return Spec(default, "int", who, per_building, lo=lo, hi=hi, zero_ok=zero_ok)


def _bool(default: bool, who: str = "mgmt", per_building: bool = False) -> Spec:
    return Spec(default, "bool", who, per_building)


def _choice(default: str, choices: tuple[str, ...], who: str = "mgmt", per_building: bool = False) -> Spec:
    return Spec(default, "choice", who, per_building, choices=choices)


SCHEMA: dict[str, Spec] = {
    # the site kind changes the words (residents / businesses, committee / representatives, "קשרי דיירים" / "פרסום") - CR Q15
    "site.kind": _choice("residential", SITE_KINDS, "sys", True),
    # COUNT-BY-TYPE-2810: a count of people says residents / businesses by the type of their units, or the site's one word for everybody
    "count.words": _choice("by_type", ("by_type", "one_word")),
    # pairing (the gate, row GATE): X phone numbers per apartment (enforced on every card write here), Y devices per number
    "pairing.phones_per_unit": _int(4, 1, 20, "mgmt", True),
    "pairing.devices_per_phone": _int(2, 1, 10, "mgmt", True),
    "pairing.at_limit": _choice("release_oldest", ("release_oldest", "refuse")),
    "pairing.approval": _bool(False),  # a new device waits for the management when the card already has one
    "pairing.code_minutes": _int(5, 2, 10, "sys"),
    "pairing.code_allowance_hour": _int(20, 5, 100, "sys"),  # TENANTS-WA-2690: pairing codes an hour on the installation (CR section 9)
    "pairing.code_allowance_day": _int(120, 10, 1000, "sys"),  # TENANTS-WA-2690 review: pairing codes a day on the installation
    "pairing.idle_revoke_days": _int(180, 30, 730, zero_ok=True),  # 0 = never
    "pairing.browser_idle_days": _int(30, 1, 90, "sys"),
    "pairing.browser_max_days": _int(90, 7, 365, "sys"),
    # messages (row MSG; WhatsApp through row WA)
    "messages.whatsapp": _choice("unpaired_or_urgent", ("unpaired_or_urgent", "always", "never")),
    "messages.whatsapp_share_pct": _int(50, 10, 80, "sys"),
    # TENANTS-WA-2690 review: ALL residents' WhatsApp (messages, urgent messages, pairing codes) together, % of the number's hourly and
    # daily budget; at most 75 so a ticket message (it starts below 80 % of the number) is never held by residents' traffic alone
    "messages.whatsapp_ceiling_pct": _int(70, 20, 75, "sys"),
    "messages.urgent_by": _choice("management", ("management", "management_and_committee")),
    "messages.receipts": _choice("names_management", ("names_management", "counts_all", "none")),
    "messages.confirm_over": _int(1, 1, 10000),
    # inquiries (row INBOX)
    "inquiries.address": _choice("committee_and_management", ("committee_and_management", "management", "committee"), "mgmt", True),
    "inquiries.photo": _bool(True),
    # payments (row PAY)
    "payments.enabled": _bool(True, "mgmt", True),
    "payments.paid_mark": _choice("report_then_approve", ("report_then_approve", "treasurer_only", "report_enough")),
    "payments.remind_before_days": _int(3, 1, 14, zero_ok=True),  # 0 = no reminder before the due date
    "payments.remind_on_day": _bool(True),
    "payments.remind_weekly_after": _bool(True),
    # RESIDENT-BILLS-2790: a resident marked "receives bills" sees the electricity and water bills of the stay in the residents' app. Off
    # until the system administrator turns it on, for the whole installation: billing is not split by building
    "bills.enabled": _bool(False, "sys"),
    # how many days after leaving a home a person still sees the bills of his stay there; 0 = nothing from the day after
    "bills.days_after_leaving": _int(0, 0, 180, "sys"),
    # RESIDENT-BILLS-PHONE-OK-2800: the bills of the days before a new number on the card open to it when the office confirms it is the same
    # resident, or by themselves when the watch week of the number is over
    "bills.new_number": _choice("office", ("office", "after_week"), "sys"),
    # what the committee sees beyond its permissions (CR section 7.3: a second condition, never a replacement)
    "committee.phones": _bool(True, "mgmt", True),  # owner Q10 (not the recommendation): visible to the whole committee
    "committee.payments": _choice("chair_treasurer", ("chair_treasurer", "committee", "nobody"), "mgmt", True),
    "committee.file": _choice("basic", ("basic", "with_payments", "full"), "mgmt", True),
    "committee.messages": _bool(True, "mgmt", True),
    # TENANTS-COMMITTEE-SCREEN-2740 (CR-TENANTS-1B-2740 section 4.4): committee mode of phase 1B - every key closed by default. The
    # screen "committee and permissions" shows them per building; "stop committee mode in the building" writes committee.app = off
    "committee.app": _bool(False, "mgmt", True),  # committee mode in the residents' app for this building
    "committee.app_devices": _choice("approved", ("approved", "any"), "sys"),  # every phone approved once / any paired phone of a member
    "committee.app_messages_per_day": _int(2, 1, 10, "mgmt", True),  # messages to the building from the phone, a day
    # TENANTS-COMMITTEE-MODE-2740 (owner answer to question 8, 19.12): links stay in a message from the phone, as before, and the
    # management may keep them out per building - off, a web address in the title or the body is refused (422 `links_not_allowed`)
    "committee.app_links": _bool(True, "mgmt", True),
    "committee.schedules": _choice("off", ("off", "immediate", "approval"), "sys", True),  # replaces phase1b.committee_schedules
    "committee.schedules_by": _choice("chair", ("chair", "committee"), "mgmt", True),  # who in the committee changes an exposed value
    "committee.schedules_devices": _choice("app", ("app", "app_and_browser"), "sys"),  # from which kind of phone
    "committee.schedules_per_day": _int(4, 1, 20, "sys"),  # changes per exposed item a day
    "committee.undo_hours": _int(24, 1, 168, "mgmt"),  # the undo window of a committee change
    # TENANTS-ANSWERS-B-2690 Q23 (owner 16.12, answer b): only the management and the system administrator edit the structure - the
    # setting `structure.editors` that could add the committee chairperson is gone (a stored old value is an unknown key: it grants
    # nothing). Q25 (answer b): merging two units where both hold a card with the same number merges the duplicate card (on by
    # default); off = the merge is refused with the duplicate card named, as before.
    "structure.merge_duplicates": _bool(True),
    # TENANTS-ANSWERS-B-2690 Q47: the pre-send screen also names those who will not get the message, for a sender who may see the
    # building's residents (off by default: counts and reasons only)
    "messages.preview_names": _bool(False),
    # privacy
    "privacy.phones_masked": _choice("masked", ("masked", "shown")),
    "privacy.codes": _choice("hidden_reveal", ("hidden_reveal", "never"), "sys"),  # applies from phase 1B
    "privacy.consent_question": _choice("after_first_sign_in", ("after_first_sign_in", "management_only")),
    # searches of the residents' list by a whole phone number, per user per minute (each one is logged; the next answers 429): a
    # system key - a management that could raise it would weaken its own check
    "privacy.phone_search_per_minute": _int(10, 1, 60, "sys"),
    # TENANTS-PRIVACY-ON-BEHALF (the owner's decision on review M1, 17.12): an erasure recorded on a resident's behalf waits this many
    # days before any manager may carry it out (0 = no wait), and the resident is told when it is recorded. System keys: a management
    # that could shorten the wait or silence the notice would weaken the resident's protection against the management itself
    "privacy.behalf_erase_wait_days": _int(7, 0, 30, "sys"),
    "privacy.behalf_notice": _bool(True, "sys"),
    # retention (CR section 5.8): the management sets the values inside floors the system administrator sets
    "retention.messages_months": _int(12, 1, 120),
    "retention.inquiries_months": _int(24, 1, 120),
    "retention.payments_months": _int(24, 1, 120),
    "retention.activity_months": _int(24, 1, 120),
    "retention.activity_sensitive_months": _int(36, 1, 120),
    "retention.link_sends_months": _int(12, 1, 120),
    "retention.former_resident_days": _int(30, 1, 365),
    "retention.floor_months": _int(6, 1, 24, "sys"),
    "retention.floor_days": _int(7, 1, 90, "sys"),
    # the residents' app (rows LINK / ANDROID): the shown name ('' = the neutral build-time name), the support line, the oldest version
    "app.name": Spec("", "text", "sys", max_len=40),
    "app.support_line": Spec("", "text", "sys", max_len=80),
    "app.min_version": _int(0, 1, 2_000_000_000, "sys", zero_ok=True),  # 0 = none
    # phase 1B switches, stored now so a building's choice survives the upgrade
    "phase1b.door": _choice("off", ("off", "chosen", "committee"), "sys", True),
    "phase1b.guests": _bool(False, "mgmt", True),
    # TENANTS-COMMITTEE-SCREEN-2740: `phase1b.committee_schedules` (a management boolean) is replaced by `committee.schedules` - see LEGACY
    # TENANTS-ANSWERS-A-2690 (owner answers 16.12) - every key below is pushed to the gate by its switch refresh (never read on a
    # request) or read by its route; docs/changes/TENANTS-ANSWERS-A-2690.md has the table.
    # Q5: join requests (`pair/start`) per client network - many residents of one cellular carrier look like one network
    "gate.join_per_10min": _int(20, 5, 200, "sys"),
    "gate.join_per_day": _int(100, 20, 2000, "sys"),
    # Q55: the gate's tracking table (per-network series in memory) and what happens when it is full of live windows. 20,000 series
    # hold a complex of 1,000 residents several times over (the change note shows the count); `shared_slow` (the recommendation,
    # security review N4) gives new clients one shared slow rate, `drop_oldest` forgets the least recently used live series
    "gate.tracking_size": _int(20000, 5000, 200000, "sys"),
    "gate.tracking_full": _choice("shared_slow", ("shared_slow", "drop_oldest"), "sys"),
    # Q57: how long the gate waits for a request's body (a normal request, a network with many slow requests, a photo upload); the
    # gate also sends them to the resident's page, which stops waiting a little after them
    "gate.request_ms": _int(3000, 2000, 10000, "sys"),
    "gate.slow_request_ms": _int(1500, 1000, 5000, "sys"),
    "gate.upload_s": _int(30, 10, 120, "sys"),
    # Q56: phones that may wait for the management's approval: at least the device limit (default 3); 0 = no limit
    "pairing.pending_max": _int(3, 1, 20, zero_ok=True),
    # TENANTS-GATE-PAIR-HOLD-ALERT-2750: a resident card whose number's new pairings entered the hold this many times within this many
    # hours, and were not resumed since the latest, is an orange line of the system health (never a banner, never a message to the
    # resident). System keys: the line is the system administrator's, and a management that could raise them would quiet its own warning
    "pairing.hold_alert_times": _int(3, 2, 20, "sys"),
    "pairing.hold_alert_hours": _int(24, 1, 168, "sys"),
    # Q17: a resident's WhatsApp to the management is handled only when the management turned it on (the opt-out word always works)
    "messages.whatsapp_inbound": _bool(False),
    # Q48: reminders by WhatsApp to residents without the app (then at most two WhatsApp messages per message, messages.WA_PER_RECIPIENT)
    "messages.whatsapp_reminders": _bool(False),
    # Q18 / Q19: the app invitation - sends of the live link per card per day; whether those who got it and did not install get it again
    "invite.per_card_day": _int(1, 1, 10),
    "invite.resend": _bool(True),
    # TENANT-DOCUMENTS-2820: the building's documents for its residents. ask_read / notify: the first position of the two switches of a new
    # document; reminders_max: for a version that asks to be read (0 = none); deleted_days: how long a deleted document can be brought back
    "documents.enabled": _bool(True, "mgmt", True),
    "documents.ask_read": _bool(True, "mgmt", True),
    "documents.notify": _bool(True, "mgmt", True),
    "documents.reminders_max": _int(3, 1, 10, zero_ok=True),
    "documents.deleted_days": _int(30, 1, 365),
    # owner 24.12.2026, "deleting a published document": one earlier version may be deleted too, or the whole document only
    "documents.delete_scope": _choice("version", ("version", "document"), "sys"),
    "documents.max_mb": _int(10, 1, 10, "sys"),
    "documents.max_pages": _int(40, 1, 100, "sys"),
    # Q34: the residents' page name ('' = the page's own "הבניין שלי" / "My Building")
    "page.name": Spec("", "text", "mgmt", max_len=40),
    # Q35: the first screen - our logo, the developer's logo (the company logo of Settings > General > system look), the site name
    "page.show_our_logo": _bool(True),
    "page.show_developer_logo": _bool(True),
    "page.show_site_name": _bool(True),
    # TENANTS-PRIVACY-NOTICE-LINK-2730: the management's privacy notice - a link on the first screen and on the printed join sheet ('' = none)
    "page.privacy_notice_url": Spec("", "text", "mgmt", max_len=NOTICE_URL_MAX, check=_https_url),
}
# TENANTS-COMMITTEE-SCREEN-2740 (CR-TENANTS-1B-2740 section 4.4): a key this version replaced, read ONCE as its successor - the stored
# value of the old key (installation or building) stands for the new key while the new key has no value of its own there; the first
# write of the document stores the successor and drops the old key. An old "on" reads as `immediate`: safe only because no schedule
# value is exposed to a committee until the system administrator exposes one (a point for the security review).
# security review F5 F2: the old switch was a management key (a building manager could set it, and it did nothing); its successor is the
# system administrator's key, so "on" is read as `approval` (every committee change waits for a manager), never as `immediate`
LEGACY: dict[str, tuple[str, dict[Any, Any]]] = {"phase1b.committee_schedules": ("committee.schedules", {True: "approval", False: "off"})}
MONTH_KEYS = tuple(k for k in SCHEMA if k.startswith("retention.") and k.endswith("_months") and k != "retention.floor_months")
CROSS_GATE_KEYS = ("gate.join_per_10min", "gate.join_per_day", "gate.request_ms", "gate.slow_request_ms")


def _stored(conn: sqlite3.Connection) -> dict[str, Any]:
    raw = get_setting(conn, SETTING_KEY)
    try:
        doc = json.loads(raw) if raw else {}
    except (ValueError, TypeError):
        doc = {}
    return doc if isinstance(doc, dict) else {}


def _valid(key: str, value: Any) -> tuple[bool, Any]:
    spec = SCHEMA.get(key)
    if spec is None:
        return False, None
    try:
        return True, spec.clean(key, value)
    except SettingsInvalid:
        return False, None


def read(conn: sqlite3.Connection) -> dict[str, Any]:
    """{"revision", "values" (every key: stored and valid, else the default), "buildings" (valid overrides of per-building keys)}."""
    stored = _stored(conn)
    rev = stored.get("revision")
    values = {k: copy.deepcopy(s.default) for k, s in SCHEMA.items()}
    stored_values = _successors(stored.get("values") if isinstance(stored.get("values"), dict) else {})
    for k, v in stored_values.items():
        ok, clean = _valid(k, v)
        if ok:
            values[k] = clean
    if _cross_problem(values):
        for k in (*MONTH_KEYS, "retention.former_resident_days", "pairing.browser_idle_days", "pairing.browser_max_days", *CROSS_GATE_KEYS):
            values[k] = SCHEMA[k].default  # a stored set that breaks a rule over several keys reads as the defaults (fail safe)
    buildings: dict[str, dict[str, Any]] = {}
    for bid, over in (stored.get("buildings") or {}).items() if isinstance(stored.get("buildings"), dict) else ():
        if not isinstance(over, dict):
            continue
        clean_over = {}
        for k, v in _successors(over).items():
            ok, clean = _valid(k, v)
            if ok and SCHEMA[k].per_building:
                clean_over[k] = clean
        if clean_over:
            buildings[str(bid)] = clean_over
    return {"revision": rev if isinstance(rev, int) and not isinstance(rev, bool) and rev >= 0 else 0, "values": values, "buildings": buildings}


def _successors(stored: dict[str, Any]) -> dict[str, Any]:
    """`stored` with every LEGACY key read as its successor (when the successor has no stored value of its own) and dropped."""
    if not any(k in stored for k in LEGACY):
        return dict(stored)
    out = {k: v for k, v in stored.items() if k not in LEGACY}
    for old, (new, mapping) in LEGACY.items():
        if old in stored and new not in out and isinstance(stored[old], bool) and stored[old] in mapping:
            out[new] = mapping[stored[old]]
    return out


def switches(conn: sqlite3.Connection) -> dict[str, Any]:
    out = dict(SWITCH_DEFAULTS)
    for name, key in SWITCH_KEYS.items():
        raw = get_setting(conn, key)
        if raw is None or raw == "":
            continue
        if name == "gate_prefix":
            out[name] = raw if GATE_PREFIX_RE.match(raw) and raw not in GATE_PREFIX_RESERVED else SWITCH_DEFAULTS[name]
        else:
            out[name] = raw == "true"
    return out


def tickets_prefix(conn: sqlite3.Connection) -> str:
    """The one prefix the tickets listener serves itself under (its address's own path, else its `public.path_prefix`)."""
    from ..tickets import links, settings_doc as tickets_settings

    pub = tickets_settings.read(conn)["public"]
    return links.effective_prefix(pub["base_url"], pub["path_prefix"])


def module_on(conn: sqlite3.Connection) -> bool:
    return (get_setting(conn, SWITCH_KEYS["enabled"], "false") or "false") == "true"


def effective(conn: sqlite3.Connection, key: str, building_id: str | None = None, *, doc: dict[str, Any] | None = None) -> Any:
    """The value that applies: the building's override (per-building keys only), else the installation value."""
    spec = SCHEMA[key]
    doc = doc or read(conn)
    if building_id and spec.per_building:
        over = doc["buildings"].get(building_id) or {}
        if key in over:
            return over[key]
    return doc["values"][key]


def _cross_problem(values: dict[str, Any]) -> str | None:
    if values["pairing.browser_idle_days"] > values["pairing.browser_max_days"]:
        return "pairing.browser_idle_days:above_max"
    for k in MONTH_KEYS:
        if values[k] < values["retention.floor_months"]:
            return f"{k}:below_floor"
    if values["retention.former_resident_days"] < values["retention.floor_days"]:
        return "retention.former_resident_days:below_floor"
    if values["gate.join_per_day"] < values["gate.join_per_10min"]:  # TENANTS-ANSWERS-A-2690 Q5: a day holds at least ten minutes
        return "gate.join_per_day:below_10min"
    # GATE-PUBLIC-HARDEN-2730 (row GATE-JOIN-LINK-SHARE): the join windows these settings give a building and the installation pass the
    # gate's consistency check (one network at most two thirds of a building's window - GATE-JOIN-LIMITS-2730 - one building at most a
    # fifth of the installation's)
    joins = gate_limits.join_windows(values["gate.join_per_10min"], values["gate.join_per_day"])
    if gate_limits.join_problem(replace(gate_limits.GateLimits(), **joins)):
        return "gate.join_per_10min:join_windows"
    if values["gate.slow_request_ms"] > values["gate.request_ms"]:  # Q57: the slow network's wait is never longer than the normal one
        return "gate.slow_request_ms:above_normal"
    return None


def clean_switch(name: str, value: Any) -> Any:
    if name not in SWITCH_KEYS:
        raise SettingsInvalid(f"switch.{name}", "unknown")
    if name == "gate_prefix":
        if not isinstance(value, str) or not GATE_PREFIX_RE.match(value):
            raise SettingsInvalid("switch.gate_prefix", "invalid")
        if value in GATE_PREFIX_RESERVED:
            raise SettingsInvalid("switch.gate_prefix", "reserved")
        return value
    if not isinstance(value, bool):
        raise SettingsInvalid(f"switch.{name}", "boolean")
    return value


def plan(conn: sqlite3.Connection, *, values: dict[str, Any] | None = None, buildings: dict[str, dict[str, Any]] | None = None,
         switch_values: dict[str, Any] | None = None) -> tuple[dict[str, Any], dict[str, dict[str, Any]], dict[str, Any]]:
    """Validate a change against the current state without writing. Returns (the new stored document, the changes {path: {from, to}},
    the switch values that change {name: value}). Raises SettingsInvalid."""
    current = read(conn)
    stored = _stored(conn)
    new_values = dict(current["values"])
    stored_values = _successors(dict(stored.get("values") or {}) if isinstance(stored.get("values"), dict) else {})
    changes: dict[str, dict[str, Any]] = {}
    for key, value in (values or {}).items():
        if key not in SCHEMA:
            raise SettingsInvalid(key, "unknown")
        clean = SCHEMA[key].clean(key, value)
        if new_values[key] != clean:
            changes[key] = {"from": new_values[key], "to": clean}
        new_values[key] = clean
        stored_values[key] = clean
    problem = _cross_problem(new_values)
    if problem:
        k, code = problem.split(":", 1)
        raise SettingsInvalid(k, code)
    stored_buildings = {k: _successors(dict(v)) for k, v in (stored.get("buildings") or {}).items() if isinstance(v, dict)} if isinstance(stored.get("buildings"), dict) else {}
    for bid, over in (buildings or {}).items():
        if not isinstance(over, dict):
            raise SettingsInvalid(f"buildings.{bid}", "type")
        mine = stored_buildings.setdefault(bid, {})
        for key, value in over.items():
            spec = SCHEMA.get(key)
            if spec is None:
                raise SettingsInvalid(f"buildings.{bid}.{key}", "unknown")
            if not spec.per_building:
                raise SettingsInvalid(f"buildings.{bid}.{key}", "not_per_building")
            before = (current["buildings"].get(bid) or {}).get(key, new_values[key])
            if value is None:
                mine.pop(key, None)
                after = new_values[key]
            else:
                after = spec.clean(f"buildings.{bid}.{key}", value)
                mine[key] = after
            if before != after or (value is None and key in (current["buildings"].get(bid) or {})):
                changes[f"buildings.{bid}.{key}"] = {"from": before, "to": after}
        if not mine:
            stored_buildings.pop(bid, None)
    sw_now = switches(conn)
    sw_changes: dict[str, Any] = {}
    for name, value in (switch_values or {}).items():
        clean = clean_switch(name, value)
        if name == "gate_prefix" and clean == tickets_prefix(conn):  # both families would want the same first path segment
            raise SettingsInvalid("switch.gate_prefix", "tickets")
        if sw_now[name] != clean:
            changes[f"switch.{name}"] = {"from": sw_now[name], "to": clean}
            sw_changes[name] = clean
    doc = {"revision": current["revision"], "values": stored_values, "buildings": stored_buildings}
    return doc, changes, sw_changes


def write(conn: sqlite3.Connection, doc: dict[str, Any], sw_changes: dict[str, Any]) -> None:
    """Store a planned document with the next revision, and the changed switches."""
    from ...db import set_setting

    doc = {**doc, "revision": int(doc.get("revision") or 0) + 1}
    set_setting(conn, SETTING_KEY, json.dumps(doc, ensure_ascii=False, separators=(",", ":"), sort_keys=True))
    for name, value in sw_changes.items():
        set_setting(conn, SWITCH_KEYS[name], value if isinstance(value, str) else ("true" if value else "false"))


def schema_rows() -> list[dict[str, Any]]:
    """The schema for the settings screen: key, default, kind, choices or range, owner, per-building."""
    out = []
    for key, s in SCHEMA.items():
        row: dict[str, Any] = {"key": key, "default": s.default, "type": s.kind, "who": s.who, "per_building": s.per_building}
        if s.choices:
            row["choices"] = list(s.choices)
        if s.kind == "int":
            row["min"], row["max"], row["zero_ok"] = s.lo, s.hi, s.zero_ok
        if s.kind == "text":
            row["max_len"] = s.max_len
        out.append(row)
    return out
