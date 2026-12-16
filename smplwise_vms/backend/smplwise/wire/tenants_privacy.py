"""Response models of routers/tenants_privacy.py (TENANTS-PRIVACY-2690; design docs/changes/CR-TENANTS-2690.md sections 5.7-5.9, 13
"Privacy"; docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11). A request names the person by the card's name and apartment only
(empty once the card was purged - the screen says "former resident"); no number, no note, no key. The copy itself is a download
(NO_JSON): its sections and keys are the allow-list of services/tenants/gate_privacy_data.py."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"POST /tenants/privacy/requests/{request_id}/copy"})
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

PrivacyKind = Literal["copy", "erase"]
PrivacyState = Literal["open", "ready", "done", "declined", "withdrawn"]
PrivacyVia = Literal["app", "management"]
DeclineReason = Literal["not_verified", "records_kept", "duplicate", "other"]


class TenantPrivacyCard(ExactModel):
    """The person a request is about: `removed` (the card was removed), `purged` (its personal columns were cleared)."""
    id: str
    name: str
    unit: str
    removed: bool
    purged: bool


class TenantPrivacyRequest(ExactModel):
    """One request. `ready_until`: a ready copy can be downloaded until then. `reason`: why it was declined."""
    id: str
    kind: PrivacyKind
    state: PrivacyState
    via: PrivacyVia
    reason: DeclineReason | None
    created_at: str
    handled_at: str | None
    ready_until: str | None
    revision: int
    building_id: str
    building: str
    card: TenantPrivacyCard


class TenantPrivacyRequests(ExactModel):
    requests: list[TenantPrivacyRequest]


class TenantPrivacyRequestOne(ExactModel):
    request: TenantPrivacyRequest


class TenantErased(ExactModel):
    """What an erasure deleted: inquiries, inquiries kept (without their text) because they became tickets, delivery rows, app-link sends."""
    ok: bool
    id: str
    inquiries: int
    kept_for_tickets: int
    deliveries: int
    link_sends: int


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


class TenantRetention(ExactModel):
    values: TenantRetentionValues
    due: TenantRetentionDue
