"""Response models of routers/tenants_messages.py (TENANTS-MSG-2690; design docs/changes/CR-TENANTS-2690.md section 8.1).
Messages to residents: what the screen needs to compose, the preview "who gets it and how", the sent message with its counts and the
read receipts the setting allows, the reminder preview, the canned messages. No model carries a phone number: a person is a card id,
a name and the unit's label."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

Reach = Literal["app", "whatsapp", "app_whatsapp", "none"]
# names: per person; counts: totals; small: hidden for this counts-only reader (an audience under three people); none: the setting is off
Receipts = Literal["names", "counts", "small", "none"]
Author = Literal["management", "committee"]
MessageState = Literal["draft", "sent", "withdrawn"]


class TenantMessagePerson(ExactModel):
    """One person in a "will not get it" group: the card, the name and the unit's label - never a number."""
    card_id: str
    name: str
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780


class TenantMessageNotReached(ExactModel):
    """The reminder will not reach these people, by reason: no_phone, no_consent, marketing_consent, whatsapp_off, whatsapp_unavailable,
    whatsapp_pending (the earlier WhatsApp of this message is still on its way), whatsapp_limit (already had the message and a
    reminder by WhatsApp). `people` is filled only for a reader who may see read receipts by name; empty for everybody else."""
    reason: str
    n: int
    people: list[TenantMessagePerson]


class TenantMessageNotReachedCount(ExactModel):
    """How many will not get the message, by reason (no names - CR 8.1)."""
    reason: str
    n: int


class TenantMessageBoard(ExactModel):
    id: str
    name: str


class TenantMessageEstimate(ExactModel):
    """The WhatsApp side of a preview: how many, whether a number is mapped, the estimated minutes from the share (None = cannot be
    estimated: no number or no slot), and `late` = it runs past a day, so some messages may wait long or be refused by the residents'
    overall ceiling - the sent message's counts then show every refusal."""
    count: int
    mapped: bool
    minutes: int | None
    share_pct: int
    urgent: bool
    late: bool


class TenantMessagePreview(ExactModel):
    """The pre-send screen. `not_reached`: counts per reason; with `names` (TENANTS-ANSWERS-B-2690 Q47: the setting
    `messages.preview_names` on and a sender who may see the residents) each group also lists its people - names and units, never a
    number."""
    names: bool = False
    building_id: str
    people: int
    units: int
    in_app: int
    by_whatsapp: int
    on_board: int
    boards: list[TenantMessageBoard]
    not_reached: list[TenantMessageNotReachedCount | TenantMessageNotReached]
    whatsapp: TenantMessageEstimate
    confirm_needed: bool
    token: str


class TenantMessageAudience(ExactModel):
    rule: str
    floors: list[str]
    units: list[str]
    roles: list[str]


class TenantMessageChannels(ExactModel):
    app: bool
    board: bool
    whatsapp: bool


class TenantMessageWhatsappCounts(ExactModel):
    """WhatsApp outcomes of a message; `interrupted` = queued when this server stopped (it was not sent by this run)."""
    queued: int
    sent: int
    refused: int
    not_sent: int
    unknown: int
    undelivered: int
    cancelled: int
    interrupted: int


class TenantMessage(ExactModel):
    """One sent message. `delivered` / `read` are None when this reader sees no read information (`receipts` none or small)."""
    id: str
    building_id: str
    title: str
    body: str
    urgent: bool
    publishing: bool
    audience: TenantMessageAudience
    channels: TenantMessageChannels
    author: Author
    mine: bool
    state: MessageState
    people: int
    in_app: int
    by_whatsapp: int
    on_board: int
    not_reached: list[TenantMessageNotReachedCount]
    whatsapp_minutes: int | None
    sent_at: str | None
    withdrawn_at: str | None
    reminders: int
    reminded_at: str | None
    revision: int
    whatsapp: TenantMessageWhatsappCounts
    whatsapp_refused_why: dict[str, int]
    delivered: int | None
    read: int | None


class TenantMessageRecipient(ExactModel):
    """A recipient with names (`tenants.receipts` while the setting is `names_management`)."""
    card_id: str
    name: str
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    reach: Reach
    reason: str | None
    delivered_at: str | None
    read_at: str | None
    whatsapp: str
    reminders: int


class TenantMessageDetail(ExactModel):
    message: TenantMessage
    receipts: Receipts
    recipients: list[TenantMessageRecipient]
    may_withdraw: bool
    may_remind: bool


class TenantMessageSent(TenantMessageDetail):
    preview: TenantMessagePreview


class TenantMessageList(ExactModel):
    messages: list[TenantMessage]
    total: int
    offset: int
    limit: int


class TenantMessageTemplate(ExactModel):
    id: str
    label: str
    title: str
    body: str
    urgent: bool


class TenantMessageTemplates(ExactModel):
    templates: list[TenantMessageTemplate]


class TenantMessageTemplateOne(ExactModel):
    template: TenantMessageTemplate


class TenantMessageOk(ExactModel):
    ok: bool
    id: str


class TenantRemindPreview(ExactModel):
    message_id: str
    unread: int
    people: int
    in_app: int
    by_whatsapp: int
    not_reached: list[TenantMessageNotReached]
    whatsapp: TenantMessageEstimate
    reminders: int
    limit: int
    token: str


class TenantMessageComposeBuilding(ExactModel):
    id: str
    name: str
    site_name: str


class TenantMessageComposeUnit(ExactModel):
    id: str
    label: str
    kind: str
    type: str | None = None  # UNIT-TYPES-2780
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    cards: int


class TenantMessageComposeFloor(ExactModel):
    id: str
    name: str
    level: int
    units: list[TenantMessageComposeUnit]


class TenantMessageComposeLimits(ExactModel):
    title: int
    body: int
    board_days: list[int]
    remind: int


class TenantMessageComposeWhatsapp(ExactModel):
    mode: Literal["unpaired_or_urgent", "always", "never"]
    share_pct: int
    mapped: bool


class TenantMessageCompose(ExactModel):
    """The messages screen for one building (the first the caller may send to when none is named); the building's keys are absent
    when the caller may send to no building."""
    buildings: list[TenantMessageComposeBuilding]
    building_id: str | None
    rules: list[str]
    templates: list[TenantMessageTemplate]
    limits: TenantMessageComposeLimits
    floors: list[TenantMessageComposeFloor] | None = None
    boards: list[TenantMessageBoard] | None = None
    site_boards: list[TenantMessageBoard] | None = None  # Q21: the boards of no building this caller may add (the management)
    notices_on: bool | None = None
    whatsapp: TenantMessageComposeWhatsapp | None = None
    may_urgent: bool | None = None
    receipts: Receipts | None = None
    confirm_over: int | None = None
    may_templates: bool | None = None
    author: Author | None = None
