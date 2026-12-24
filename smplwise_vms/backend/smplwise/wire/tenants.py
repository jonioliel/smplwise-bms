"""Response models of routers/tenants.py (TENANTS-CORE-2690; design docs/changes/CR-TENANTS-2690.md sections 5.1, 6, 8.1).
A list never carries a full phone number: `phone_masked` (the last two digits) or null when the caller may not see numbers; the number
itself leaves only through POST /tenants/cards/{id}/phone/reveal, after its log rows are written."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from . import ExactModel
from .customers import CustomerDone
from .unit_name import UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

UnitKind = Literal["apartment", "shop", "office", "storage", "parking", "vacant"]  # services/tenants/model.UNIT_KINDS
CardRole = Literal["owner", "tenant", "committee", "committee_chair", "committee_treasurer", "business", "other"]
Consent = Literal["unknown", "yes", "no"]


class TenantsSwitches(ExactModel):
    """The module switch and the residents' gate switches of this installation (`gate_*`: never exported or restored)."""
    enabled: bool
    gate_enabled: bool
    gate_prefix: str
    gate_browser: bool


class TenantsSettingSpec(ExactModel):
    """One setting for the settings screen: the default, the kind, the choices or the range (`zero_ok`: 0 = off / never / none is also
    accepted), who changes it (`mgmt` = tenants.configure, `sys` = system.configure) and whether a building may override it."""
    key: str
    default: Any
    type: Literal["int", "bool", "choice", "text"]
    who: Literal["mgmt", "sys"]
    per_building: bool
    choices: list[str] | None = None
    min: int | None = None
    max: int | None = None
    zero_ok: bool | None = None
    max_len: int | None = None


class TenantsSettingsCan(ExactModel):
    """`mgmt`: may change the management keys at the installation; `sys`: the system keys and the switches; `mgmt_buildings`: the
    buildings whose overrides this caller may change."""
    mgmt: bool
    sys: bool
    mgmt_buildings: list[str]


class TenantsPlace(ExactModel):
    """A building whose overrides this caller may change (every live building for the system administrator)."""
    id: str
    name: str
    site_name: str


class TenantsSettings(ExactModel):
    """GET/PUT /tenants/settings: every key's value (stored and valid, else the default), the per-building overrides, the switches, the
    schema, what this caller may change and the buildings whose overrides it may change (`places`). `revision` is sent back with a
    change (409 tenants_settings_moved when stale)."""
    revision: int
    switches: TenantsSwitches
    values: dict[str, Any]
    buildings: dict[str, dict[str, Any]]
    schema_: list[TenantsSettingSpec] = Field(alias="schema")
    can: TenantsSettingsCan
    places: list[TenantsPlace]


class TenantsCan(ExactModel):
    """What the caller holds somewhere (any building): one flag per tenants permission."""
    view: bool
    manage: bool
    structure: bool
    phones: bool
    file: bool
    file_export: bool
    reveal: bool
    messages_send: bool
    messages_urgent: bool
    receipts: bool
    inbox: bool
    inbox_committee: bool
    payments_view: bool
    payments_manage: bool
    committee: bool
    configure: bool
    committee_manage: bool  # TENANTS-COMMITTEE-SCREEN-2740: the three permissions of committee mode (the "committee and permissions" tab)
    committee_expose: bool
    committee_approve: bool


class TenantsBuilding(ExactModel):
    """One building the caller may read, with its counts and the building's effective site kind (the words of the screens). `committee`:
    the committee settings bind this caller here (a committee holder who does not manage the building)."""
    id: str
    name: str
    site_id: str
    site_name: str
    kind: Literal["residential", "commercial", "mixed"]
    floors: int
    units: int
    cards: int
    committee: bool
    can_manage: bool
    sees_phones: bool


class TenantsSummary(ExactModel):
    """GET /tenants/summary: the buildings the caller may read (empty without tenants.view) and the caller's permissions anywhere."""
    kind: Literal["residential", "commercial", "mixed"]
    buildings: list[TenantsBuilding]
    can: TenantsCan


class TenantUnit(ExactModel):
    """One unit on a floor: its label, kind, entrance, order, live card count and state (`occupied` with a card, `empty` without,
    `vacant` for a unit marked vacant). UNIT-TYPES-2780: `kind` is what it behaves like, `type` what it is called (a key of
    GET /tenants/unit-types; null for a vacant unit nobody gave a type)."""
    id: str
    floor_id: str
    label: str
    kind: UnitKind
    entrance: str
    sort_order: int
    cards: int
    state: Literal["occupied", "empty", "vacant"]
    revision: int
    area_centi: int | None = None  # TENANTS-PAY-BY-SIZE-2730: hundredths of a square metre (8550 = 85.50 m2); None = not set
    type: str | None
    unit_name: UnitName


class TenantFloor(ExactModel):
    id: str
    name: str
    level: int
    units: list[TenantUnit]


class TenantsStructure(ExactModel):
    """GET /tenants/buildings/{id}/structure: the building picture - its floors from the tree with their units; `revision` changes on
    any unit write in the building."""
    building_id: str
    floors: list[TenantFloor]
    revision: str


class TenantCardApp(ExactModel):
    """The residents' app on this card: `paired` with at least one active device, `link_sent` after a link was sent, else `none`."""
    state: Literal["none", "link_sent", "paired"]
    link_sent_at: str | None
    devices: int


class TenantCardExtraUnit(ExactModel):
    """TENANTS-MULTI-UNIT: one extra unit of a card (same building as its home unit). `lives_from` (the first month its payments
    count) is the management's: null for a caller without `tenants.manage` on the building."""
    unit_id: str
    label: str
    unit_name: UnitName | None = None
    floor_id: str
    lives_from: str | None


class TenantCard(ExactModel):
    """One resident card in a list. `phone_masked`: the last two digits behind dots, null without a number or when the caller may not
    see numbers on this building (the committee settings included). `wa_consent`, `lives_from`, `lives_until` and `lang` are the
    management's: null for a caller without `tenants.manage` on the building (CR 7.1 gives `tenants.view` the name, the apartment, the
    role and the app state)."""
    id: str
    unit_id: str
    name: str
    role: CardRole
    phone_masked: str | None
    wa_consent: Consent | None
    app: TenantCardApp
    lives_from: str | None
    lives_until: str | None
    lang: Literal["he", "en"] | None
    revision: int
    extra_units: list[TenantCardExtraUnit] = []  # TENANTS-MULTI-UNIT: the card's other units, for every reader of the card
    extra_unit: bool = False  # TENANTS-MULTI-UNIT: this list shows the card in one of its extra units (not its home unit)


class TenantNumberWatch(ExactModel):
    """TENANTS-PRIVACY-PHONE-SWAP-2730: the week after the management wrote a new number on the card (the management's only). Until
    `until` a copy or erasure request recorded for the card waits, and whoever wrote the number does not carry it out
    (`changed_by_you`: the caller did); the new number's phone does not see the card's earlier inquiries until another manager
    confirmed it is the same person (`same_person_at`). `closed` (absent otherwise): that was taken back, and only whoever keeps the
    bills says it again - not the caller (RESIDENT-BILLS-PHONE-OK-REST-2810)."""
    changed_at: str
    until: str
    changed_by_you: bool
    same_person_at: str | None
    closed: bool = False


class TenantCardDetail(TenantCard):
    """One card in full. `phone_shown` only on a READ of the card when the setting shows numbers unmasked and the caller may see them
    (the read is logged as a reveal; a write's answer never carries it); `note` and the bookkeeping fields (`phone_confirmed`,
    `wa_consent_via`, `marketing_consent`, `link_sent_count`, `created_at`, `updated_at`) only for a caller who may manage the card
    (null otherwise). TENANTS-GATE-PAIR-RESUME-2730: `pairing_blocked_until` (the management's only, absent otherwise): until when
    new pairings of the card's number are held - the gate's pause or a lasting per-number cap - or null."""
    building_id: str
    floor_id: str
    phone_confirmed: bool | None
    wa_consent_via: Literal["app", "management", "import", "inbound"] | None
    marketing_consent: Consent | None
    link_sent_count: int | None
    note: str | None = None
    phone_shown: str | None = None
    created_at: str | None
    updated_at: str | None
    number_watch: TenantNumberWatch | None = None  # TENANTS-PRIVACY-PHONE-SWAP-2730: a manager's view while the week runs
    # TENANTS-GATE-PAIR-RESUME-2730: until when (UTC) new pairings of the card's number are held - the residents' gate's pause after
    # three failed attempts, or a per-number cap that lasts more than two minutes; null when nothing is held. The management's only
    # (absent otherwise), like `note`: the card's "paused until" and its "resume pairing" key (POST .../pairing/resume)
    pairing_blocked_until: str | None = None
    # RESIDENT-BILLS-2790: marked "receives bills" at a customer - a new number ends the mark. The management's, while there are customer
    # cards (absent otherwise); null: this caller does not see bills and is not told
    sees_bills: bool | None = None


class TenantCardList(ExactModel):
    """GET /tenants/units/{id}/cards: the unit and its live cards."""
    unit: TenantUnit
    cards: list[TenantCard]


class TenantCardAnswer(ExactModel):
    """A card write or read: the card as this caller sees it."""
    card: TenantCardDetail
    customer: CustomerDone = None  # CUSTOMER-TWO-DOORS-2780: on the creation only, while the customers are on


class TenantCardRemoved(ExactModel):
    ok: bool
    id: str


class TenantPhoneReveal(ExactModel):
    """POST /tenants/cards/{id}/phone/reveal: the number (digits with the country code) and its display form; the log rows are written
    before this answer leaves."""
    phone: str
    display: str
