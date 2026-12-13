"""Response models of the scheduled monthly building-report delivery (routers/insights.py, `/api/v1/reports/building/delivery...`;
MONTHLY-REPORT-EMAIL-2650, docs/changes/MONTHLY-REPORT-EMAIL-2650.md). The other insights routes answer their models' dicts unmodelled
(scripts/wire_ratchet_baseline.json). No address or number is ever in these answers: a person is a name, an address a masked hint."""
from __future__ import annotations

from typing import Literal

from . import WireModel

Lang = Literal["he", "en", "recipient"]
Reach = Literal["ok", "no_address", "no_consent", "no_permission"]
SendStatus = Literal["queued", "held", "retry", "sent", "failed", "skipped"]


class DeliveryConfig(WireModel):
    """The editable setup and the enable state."""
    dom: int
    at: str
    lang: Lang
    email: bool
    whatsapp: bool
    users: list[str]
    email_users: list[str]
    attach_pdf: bool
    enabled: bool
    enabled_at: str | None


class DeliveryRecipient(WireModel):
    """An active user: the WhatsApp reach, the e-mail reach (his own address), the masked address and his role names."""
    id: str
    name: str
    reach: Reach
    email_reach: Literal["ok", "no_address", "no_permission"]
    email_hint: str | None
    roles: list[str]


class DeliveryLast(WireModel):
    """The latest planned month: rows per status, and how many may not have arrived (never resent automatically)."""
    month: str
    counts: dict[str, int]
    unknown: int


class DeliveryLogRow(WireModel):
    """One row of the ledger as the card lists it."""
    id: str
    month: str
    channel: Literal["email", "whatsapp"]
    recipient: str | None
    recipient_kind: Literal["user", "address"]
    status: SendStatus
    reason: str | None
    attempts: int
    at: str | None
    retryable: bool


class DeliveryTest(WireModel):
    """The last "send a test now"."""
    at: str | None
    by: str | None
    to: str | None
    month: str | None
    status: str | None
    reason: str | None
    attached: bool


class DeliveryAddress(WireModel):
    """A notification address for the test picker: the ledger key and the masked address."""
    key: str
    hint: str


class DeliveryView(WireModel):
    """GET / PUT /reports/building/delivery."""
    config: DeliveryConfig
    problems: list[str]
    email_ready: bool
    recipients: list[DeliveryRecipient]
    planned_month: str | None
    last: DeliveryLast | None
    log: list[DeliveryLogRow]
    last_test: DeliveryTest | None
    addresses: list[DeliveryAddress]
    next_send: str | None
    can_enable: bool
    me_email: str | None


class DeliveryRetryAnswer(DeliveryView):
    """POST /reports/building/delivery/retry: the rows queued again, then the card as GET answers it."""
    queued: int


class DeliveryTestAnswer(WireModel):
    """POST /reports/building/delivery/test: what happened to the test mail (`reason` = the mail failure class, or why the PDF did not go
    with a sent mail)."""
    status: Literal["sent", "failed"]
    reason: str | None
    attached: bool
    month: str
    to: str
    at: str
