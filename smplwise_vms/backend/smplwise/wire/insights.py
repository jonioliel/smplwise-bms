"""Response models of the scheduled monthly building-report delivery (routers/insights.py, `/api/v1/reports/building/delivery...`;
MONTHLY-REPORT-EMAIL-2650, docs/changes/MONTHLY-REPORT-EMAIL-2650.md). `PATCH /insights/settings`: LOST-EDITS-REST-B-2830. The other insights routes answer their models' dicts unmodelled
(scripts/wire_ratchet_baseline.json). No address or number is ever in these answers: a person is a name, an address a masked hint."""
from __future__ import annotations

from typing import Literal

from . import Num, WireModel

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
    attach_certificate: bool  # re-review M3: the month's signed recording certificate goes with the PDF (its own switch, off by default)
    enabled: bool
    enabled_at: str | None


class DeliveryRecipient(WireModel):
    """An active user who may read the report (or one already chosen): the WhatsApp reach, the e-mail reach (his own address), the masked
    address and his role names - the last two only for a person who may read the report."""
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
    """One row of the ledger as the card lists it (`document`: SHIFT-AUTO-2670, the viewing report's rows only for its readers)."""
    id: str
    month: str
    document: Literal["building", "viewing"]
    channel: Literal["email", "whatsapp"]
    recipient: str | None
    recipient_kind: Literal["user", "address"]
    status: SendStatus
    reason: str | None
    attempts: int
    at: str | None
    retryable: bool
    late: bool  # planned two or more months after its report month: "sent late"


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
    """A notification address for the test picker: its key (an HMAC under an installation secret) and the masked address."""
    key: str
    hint: str


class DeliveryViewing(WireModel):
    """SHIFT-AUTO-2670: the camera viewing report's part of the card - only for a caller who may open that report (audit.read)."""
    enabled: bool
    users: list[str]
    problems: list[str]
    recipients: list[DeliveryRecipient]
    ineligible: int
    last: DeliveryLast | None
    last_test: DeliveryTest | None
    next_send: str | None


class DeliveryView(WireModel):
    """GET / PUT /reports/building/delivery."""
    config: DeliveryConfig
    problems: list[str]
    email_ready: bool
    recipients: list[DeliveryRecipient]
    ineligible: int  # active users who may not read the report: counted, never listed
    held_sections: list[str]  # sections a newer version added that the delivery does not send until the section choice is saved
    planned_month: str | None
    last: DeliveryLast | None
    log: list[DeliveryLogRow]
    last_test: DeliveryTest | None
    addresses: list[DeliveryAddress]
    next_send: str | None
    viewing: DeliveryViewing | None
    can_enable: bool
    me_email: str | None
    certificate_available: bool  # this build has the recording certificate (the switch is offered only then)
    can_certificate: bool  # the caller holds reports.building and may turn the certificate switch on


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


class InsightDoorPair(WireModel):
    """A door: its sensor, its lock and its exit buttons."""
    sensor_entity_id: str
    lock_entity_id: str | None
    rex_entity_ids: list[str]
    invert: bool


class InsightDoors(WireModel):
    before_s: int
    after_s: int
    min_open_s: int
    pairs: list[InsightDoorPair]


class InsightWaste(WireModel):
    empty_after_min: int
    min_waste_min: int
    night_min_min: int
    energy_factor: Num
    energy_min_kwh: Num
    baseline_weeks: int
    baseline_min_coverage: Num
    domains: list[str]
    night_from: str
    night_to: str


class InsightGenerator(WireModel):
    min_run_s: int


class InsightReport(WireModel):
    """`known`: only while a save is on its way (services/insights_common.save takes it out)."""
    sections: list[str]
    generator_runs: Literal["report_readers", "generator_viewers", "off"]
    known: list[str] = []


class InsightSettingsDoc(WireModel):
    """The thresholds, the door pairs and what is in the report (services/insights_common.load)."""
    doors: InsightDoors
    waste: InsightWaste
    generator: InsightGenerator
    report: InsightReport


class InsightSettingsAnswer(WireModel):
    """PATCH /insights/settings: what is stored now."""
    settings: InsightSettingsDoc
    switches: dict[str, bool]
    can_switch: bool
    sections: list[str]
    domains: list[str]
