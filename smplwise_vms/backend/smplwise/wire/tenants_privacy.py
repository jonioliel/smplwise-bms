"""Response models of routers/tenants_privacy.py (TENANTS-PRIVACY-2690; design docs/changes/CR-TENANTS-2690.md sections 5.7-5.9, 13
"Privacy"; docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11). A request names the person by the card's name and apartment only
(empty once the card was purged - the screen says "former resident"); no number, no note, no key. The copy itself is a download
(NO_JSON): its sections and keys are the allow-list of services/tenants/gate_privacy_data.py."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import TenantNumberWatch, UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"POST /tenants/privacy/requests/{request_id}/copy"})
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

PrivacyKind = Literal["copy", "erase"]
PrivacyState = Literal["open", "ready", "done", "declined", "withdrawn"]
PrivacyVia = Literal["app", "management"]
DeclineReason = Literal["not_verified", "records_kept", "duplicate", "other"]
# TENANTS-PRIVACY-ON-BEHALF (owner M1, re-review L1/L2/M2): how the resident was told ('' = a request from the app): `page` = posted on
# the residents' page; the WhatsApp notice queued / sent / failed / limited; `page_` + the WhatsApp state when both. Why it was withdrawn
PrivacyNotice = Literal["", "page", "whatsapp_queued", "whatsapp_sent", "whatsapp_failed", "whatsapp_limited", "page_whatsapp_queued",
                        "page_whatsapp_sent", "page_whatsapp_failed", "page_whatsapp_limited", "none", "off"]
WithdrawnWhy = Literal["number_changed", "card_purged", "not_requested"]
# TENANTS-PRIVACY-PHONE-SWAP-2730: why the caller does not carry an open request out - they recorded it in the management, or they wrote
# the card's number in the week before it came
SecondWhy = Literal["recorded", "number_changed"]
# TENANTS-PRIVACY-PHONE-SWAP-2730 review fix 1 (19.12): whether the card's previous number was told of the change that opened the week
NumberNotice = Literal["sent", "pending", "not_sent"]


class TenantPrivacyCard(ExactModel):
    """The person a request is about: `removed` (the card was removed), `purged` (its personal columns were cleared)."""
    id: str
    name: str
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    removed: bool
    purged: bool


class TenantPrivacyRequest(ExactModel):
    """One request. `ready_until`: a ready copy can be downloaded until then. `reason`: why it was declined. `building_id`: the card's
    building now. `second_needed`: the caller recorded this open request in the management - another manager carries it out.
    `asked_by_name` (TENANTS-PRIVACY-ON-BEHALF): who recorded it in the management on the resident's behalf - the display name, with
    the username beside it when they differ ("" for a request from the app, or an account purged since or not known here). The owner's
    M1 decision: `hold_until` - an erasure recorded on the resident's behalf is not carried out before it; `on_hold` - it is open and
    that time has not come (409 `tenants_privacy_on_hold` until then); `notice` - how the resident was told; `withdrawn_why`.
    TENANTS-PRIVACY-PHONE-SWAP-2730: `number_changed_at` - the management wrote a new number on the card and this request came inside the
    week after (it waits until the week ends, for a copy too); `second_why` - why the caller does not carry it out (`second_needed`).
    Review fix 1 (19.12): `number_notice` - for such a request, whether the previous number was told of the change (null otherwise).
    TENANTS-NUMBER-CHANGE-HISTORY-2730: `copy_from` - an open or ready copy asked inside that week and not confirmed as the same person
    holds only what was recorded on the card since this time (null: the whole copy)."""
    id: str
    kind: PrivacyKind
    state: PrivacyState
    via: PrivacyVia
    asked_by_name: str
    reason: DeclineReason | None
    created_at: str
    handled_at: str | None
    ready_until: str | None
    revision: int
    building_id: str
    building: str
    second_needed: bool
    second_why: SecondWhy | None
    number_changed_at: str | None
    number_notice: NumberNotice | None
    copy_from: str | None
    hold_until: str | None
    on_hold: bool
    notice: PrivacyNotice
    withdrawn_why: WithdrawnWhy | None
    card: TenantPrivacyCard


class TenantPrivacyRequests(ExactModel):
    requests: list[TenantPrivacyRequest]


class TenantPrivacyRequestOne(ExactModel):
    request: TenantPrivacyRequest


class TenantPrivacyFulfilled(TenantPrivacyRequestOne):
    """`left_over`, after an erasure: the customers that still have a detail the system does not know whose it is (the card asks)."""
    left_over: list[str] = []


class TenantPrivacyRecorded(ExactModel):
    """A request recorded on a resident's behalf (TENANTS-PRIVACY-ON-BEHALF). `existing`: an open request of that kind was there already
    (asked in the app, or recorded earlier) - it is the answer, and nothing new was recorded or logged."""
    request: TenantPrivacyRequest
    existing: bool


class TenantNumberWatchAnswer(ExactModel):
    """POST /tenants/cards/{card_id}/same-person (TENANTS-PRIVACY-PHONE-SWAP-2730): the card's watch week after the confirmation, and
    the card's new revision."""
    number_watch: TenantNumberWatch | None
    revision: int


class TenantRetentionValues(ExactModel):
    messages_months: int
    inquiries_months: int
    payments_months: int
    activity_months: int
    activity_sensitive_months: int
    link_sends_months: int
    former_resident_days: int


class TenantRetentionDue(ExactModel):
    """Rows due now (the next hourly pass deletes them)."""
    messages: int
    inquiries: int
    payments: int
    activity: int
    link_sends: int
    former_residents: int


class TenantOptOutCounts(ExactModel):
    """The WhatsApp opt-out word since the server started: received (queued), applied (a consent withdrawn), unchanged (no live card of
    the number or nothing to withdraw), retried, failed (given up after the retries), dropped (a full queue). Numbers only."""
    received: int
    applied: int
    unchanged: int
    retried: int
    failed: int
    dropped: int


class TenantRetention(ExactModel):
    """`due`: rows due now in the caller's buildings."""
    values: TenantRetentionValues
    due: TenantRetentionDue
    opt_out: TenantOptOutCounts
