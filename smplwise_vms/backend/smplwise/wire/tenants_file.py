"""Response models of routers/tenants_file.py (TENANTS-FILE-2690; design docs/changes/CR-TENANTS-2690.md sections 2.1, 6, 7.3, 8.1, 13
"Resident file"). The file never carries a full phone number (the card's `phone_masked`, the history's last two digits), a hidden value
(only the logged reveal answers one), a message text or an inquiry's conversation: a part row is what the part's own screen lists."""
from __future__ import annotations

from typing import Any, Literal

from . import ExactModel
from .tenants import TenantCard, UnitKind, UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"GET /tenants/cards/{card_id}/file/export", "GET /tenants/units/{unit_id}/file/export"})
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

PartId = Literal["details", "inquiries", "access", "payments", "messages", "activity"]
Level = Literal["basic", "with_payments", "full"]
SiteKind = Literal["residential", "commercial", "mixed"]


class TenantFilePartCount(ExactModel):
    """One part this caller sees, with its number of rows (the access part: 0 until the door phase)."""
    id: PartId
    count: int


class TenantFileCan(ExactModel):
    """`export`: `tenants.file.export` on the building (the committee roles do not carry it); `reveal_phone`: may show the number (the
    core's logged reveal); `reveal`: may show a hidden value of the access part (`tenants.reveal`, the full file)."""
    export: bool
    reveal_phone: bool
    reveal: bool


class TenantFileCard(TenantCard):
    """The core's card view (masked number per the committee settings; the management's fields null for others) and its place."""
    unit_label: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    floor_id: str
    floor_name: str
    building_id: str
    building_name: str


class TenantFileUnitRef(ExactModel):
    """The card's unit and how many live residents it has (the apartment file shows them all)."""
    id: str
    label: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    residents: int


class TenantFile(ExactModel):
    """GET /tenants/cards/{id}/file: the header of the resident file, the parts this caller sees and their counts. `level`: the file
    this caller sees (`full`, or the committee's `basic` / `with_payments` per `committee.file`); `tickets_on`: the tickets module is on
    (inquiries then carry their ticket)."""
    card: TenantFileCard
    kind: SiteKind
    level: Level
    parts: list[TenantFilePartCount]
    tickets_on: bool
    can: TenantFileCan
    unit: TenantFileUnitRef


class TenantFileUnit(ExactModel):
    id: str
    label: str
    kind: UnitKind  # TENANTS-UNIT-KIND-PARKING-2740: the one unit-kind type (it was its own copy of the list)
    type: str | None = None  # UNIT-TYPES-2780
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    floor_id: str
    floor_name: str
    building_id: str
    building_name: str


class TenantUnitFile(ExactModel):
    """GET /tenants/units/{id}/file: the apartment file - the unit, ALL its live residents (each with the core's card view), the former
    residents' count (the management only; 0 for others), the parts this caller sees over the whole unit and their counts."""
    unit: TenantFileUnit
    kind: SiteKind
    level: Level
    residents: list[TenantCard]
    former: int
    parts: list[TenantFilePartCount]
    tickets_on: bool
    can: TenantFileCan


class TenantFileTicket(ExactModel):
    """The service ticket an inquiry became, read from the tickets module (only while it is on)."""
    id: str
    number: int
    status: str
    final: bool


class TenantFileRow(ExactModel):
    """One row of a part. Every row: `id` and `at` (the time it sorts by; a payment's due day). In the apartment file every row also
    names its resident (`card_id`, `card_name`; null for a row of the unit itself).
    * details / activity: `action` (the activity log's closed vocabulary), who (`actor_kind`, the user's name - never a resident's
      device or number), `detail` (content-free: "from -> to" per field, ids, closed words), `about` (an inquiry's subject, a message's
      or a demand's title, the units of a move) and `sensitive` (reveals and exports);
    * inquiries: `subject`, `addressed_to`, `state`, `ticket`;
    * payments: `charge_id`, `title`, `period`, `due_date`, `state`, `amount_minor`, `currency`, `means`, `reported_by_card` (to a
      holder of `tenants.payments.manage` only, in the resident file), `unit_label` (TENANTS-MULTI-UNIT: the row's unit, when the card
      holds more than one);
    * messages: `title`, `urgent`, `state`, `reach`, `delivered_at` / `read_at` (null unless the reader sees receipts by name),
      `whatsapp`."""
    id: str
    at: str | None
    card_id: str | None = None
    card_name: str | None = None
    action: str | None = None
    actor_kind: Literal["resident", "user", "system"] | None = None
    actor_name: str | None = None
    detail: dict[str, Any] | None = None
    about: str | None = None
    sensitive: bool | None = None
    subject: str | None = None
    addressed_to: str | None = None
    state: str | None = None
    ticket: TenantFileTicket | None = None
    charge_id: str | None = None
    title: str | None = None
    period: str | None = None
    due_date: str | None = None
    amount_minor: int | None = None
    currency: str | None = None
    means: str | None = None
    reported_by_card: bool | None = None
    unit_label: str | None = None
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    urgent: bool | None = None
    reach: str | None = None
    delivered_at: str | None = None
    read_at: str | None = None
    whatsapp: str | None = None


class TenantFileHidden(ExactModel):
    """A hidden value of the access part: `never` (the setting never shows it), `hidden` (a value exists; "show" reveals it, logged),
    `none` (nothing stored - always in phase 1A)."""
    value: Literal["code"]
    state: Literal["never", "hidden", "none"]


class TenantFileAccess(ExactModel):
    """The access part until the door phase: no grant and no history yet."""
    phase: Literal["door_phase"]
    hidden: list[TenantFileHidden]


class TenantFilePage(ExactModel):
    """GET .../file/{part}: one page of a part (`offset`, `limit` <= 50, `total`). `limited`: the details part below the full file (the
    history is the management's). `access`: the access part's state."""
    part: PartId
    offset: int
    limit: int
    total: int
    rows: list[TenantFileRow]
    limited: bool | None = None
    access: TenantFileAccess | None = None


class TenantFileReveal(ExactModel):
    """POST /tenants/cards/{id}/file/reveal: the hidden value, after its activity row and audit row were committed; the screen hides
    it again after `hide_after_s` seconds."""
    value: Literal["code"]
    shown: str
    hide_after_s: int
