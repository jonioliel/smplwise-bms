"""Response models of routers/shift_handover.py (SHIFT-HANDOVER-2640)."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class ShiftHandoverWindow(ExactModel):
    """The shift the handover covers, [from, to) in UTC, and its length in whole minutes."""
    from_: str = Field(alias="from")
    to: str
    minutes: int


class ShiftHandoverAuthor(ExactModel):
    name: str
    me: bool


class ShiftHandoverReadMark(ExactModel):
    """One reader who acknowledged the handover, and when (UTC)."""
    name: str
    at: str
    me: bool


class ShiftHandover(ExactModel):
    """SHIFT-HANDOVER-2640: one handover for this reader - the window, the author, the notes, the open items handed on and the ones closed,
    who read it; `can_read` = this reader may acknowledge it now; `summary_available` = the window's rows are still kept (the summary of
    the window is the reader's own: GET /reports/shift)."""
    id: str
    created_at: str
    window: ShiftHandoverWindow
    author: ShiftHandoverAuthor
    notes: str
    items: list[str]
    closed: list[str]
    previous_id: str | None
    reads: list[ShiftHandoverReadMark]
    state: Literal["waiting", "read"]
    read_by_me: bool
    can_read: bool
    summary_available: bool


class ShiftHandoverDraft(ExactModel):
    """Where the current shift and the end-of-shift form start: the shift's start (`source`: the latest handover; `clamped` when that is
    older than 72 hours - the start is then 72 hours back; `default` - `default_hours` back before the first handover), the open items
    carried from the latest handover and its id (sent back as `previous_id`; both empty for a reader who is not site-wide)."""
    from_: str = Field(alias="from")
    source: Literal["last_handover", "clamped", "default"]
    default_hours: int
    items: list[str]
    previous_id: str | None


class ShiftHandoverPrevious(ExactModel):
    """The window the latest handover covered (the "previous shift" period of the screen): times only, never the handover's text, and
    whether its summary can still be read (the window's rows are kept for the notifications' retention)."""
    from_: str = Field(alias="from")
    to: str
    minutes: int
    summary_available: bool


class ShiftHandoverCurrent(ExactModel):
    """SHIFT-HANDOVER-2640: the periods (the window the latest handover covered, the current shift's start in `draft`), the latest handover
    (site-wide readers only; null before the first), whether it waits for this reader, and the draft of the next one. `access`: `site`
    (`reports.shift` at the installation: the handovers' free text) or `scoped` (bound to floors: the periods and the own summary only)."""
    access: Literal["site", "scoped"]
    previous: ShiftHandoverPrevious | None
    zone: str
    latest: ShiftHandover | None
    pending: bool
    draft: ShiftHandoverDraft


class ShiftHandoverPage(ExactModel):
    """SHIFT-HANDOVER-2640: one page of the history, newest first."""
    zone: str
    handovers: list[ShiftHandover]
    total: int
    page: int
    pages: int
    size: int


class ShiftHandoverDetail(ExactModel):
    """SHIFT-HANDOVER-2640: one handover (also the answer of writing and of acknowledging one)."""
    zone: str
    handover: ShiftHandover


class ShiftHandoverPending(ExactModel):
    """SHIFT-HANDOVER-2640: navigation only - is the part on, and does the latest handover wait for this reader."""
    enabled: bool
    pending: bool
    latest_id: str | None


class ShiftHandoverSettingsValues(ExactModel):
    enabled: bool
    default_hours: int
    keep_days: int


class ShiftHandoverRange(ExactModel):
    default: int
    min: int
    max: int


class ShiftHandoverRanges(ExactModel):
    hours: list[int]
    keep_days: ShiftHandoverRange


class ShiftHandoverSettings(ExactModel):
    """SHIFT-HANDOVER-2640: the switch of the shift summary and handover, the default shift length and how long the history is kept."""
    values: ShiftHandoverSettingsValues
    ranges: ShiftHandoverRanges


# ---------------------------------------------------------------- SHIFT-AUTO-2670: the summary sends itself

ShiftDeliveryChannel = Literal["email", "whatsapp"]


class ShiftDeliveryConfig(ExactModel):
    """The editable setup and the switch: `when` a shift is handed over or every morning `at` a local hour; `unattended` = also the shifts
    nobody closed / the days nobody worked."""
    enabled: bool
    when: Literal["handover", "morning"]
    at: str
    unattended: bool
    email_users: list[str]
    whatsapp_users: list[str]


class ShiftDeliveryRecipient(ExactModel):
    """A person who may read the summary (or one already chosen who no longer may): how he can be reached; the address only masked."""
    id: str
    name: str
    reach: Literal["ok", "no_address", "no_consent", "no_permission"]
    email_reach: Literal["ok", "no_address", "no_permission"]
    email_hint: str | None
    roles: list[str]


class ShiftDeliveryCounts(ExactModel):
    sent: int
    waiting: int
    failed: int
    skipped: int


class ShiftDeliveryRow(ExactModel):
    """One person's message of the last shift, by name."""
    recipient: str | None
    channel: ShiftDeliveryChannel
    status: Literal["queued", "held", "retry", "sent", "failed", "skipped"]
    reason: str | None
    at: str | None


class ShiftDeliveryLast(ExactModel):
    """The last shift the automatic sending dealt with: `planned` = a message for every chosen person; `nobody` worked; `already_sent` = closed
    after its message had gone out; `missed` = the server was not running for too long."""
    kind: Literal["handover", "morning", "unattended"]
    from_: str = Field(alias="from")
    to: str
    outcome: Literal["planned", "nobody", "already_sent", "missed"]
    at: str
    counts: ShiftDeliveryCounts
    rows: list[ShiftDeliveryRow]


class ShiftDeliveryTest(ExactModel):
    """The last "send me a test now"."""
    status: Literal["sent", "failed"]
    reason: str | None
    channel: ShiftDeliveryChannel
    to: str | None
    at: str
    by: str | None


class ShiftDeliveryMe(ExactModel):
    """Where the caller's own test would go: the masked e-mail, and whether a number is there with consent."""
    email: str | None
    whatsapp: Literal["ok", "no_address", "no_consent"]


class ShiftDeliveryView(ExactModel):
    """GET / PUT /shift-handovers/delivery."""
    config: ShiftDeliveryConfig
    problems: list[Literal["shift_off", "no_recipients", "email_not_configured"]]
    email_ready: bool
    recipients: list[ShiftDeliveryRecipient]
    ineligible: int
    zone: str
    next_send: str | None
    shift_hours: int
    last: ShiftDeliveryLast | None
    last_test: ShiftDeliveryTest | None
    me: ShiftDeliveryMe


class ShiftDeliveryTestAnswer(ExactModel):
    """POST /shift-handovers/delivery/test: what happened to the test message (`to` = the masked e-mail, null for WhatsApp)."""
    status: Literal["sent", "failed"]
    reason: str | None
    channel: ShiftDeliveryChannel
    to: str | None
    at: str
