"""Response models of routers/tenants_inquiries.py (TENANTS-INBOX-2690; design docs/changes/CR-TENANTS-2690.md sections 5.4, 8.1).
Residents' inquiries as the management and the committee see them, and the installation's canned replies. No phone number is ever
part of an answer; the resident is named by the card's name, the unit and the building."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"GET /tenants/inquiries/{inquiry_id}/photos/{photo_id}"})
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

Addressee = Literal["committee", "management"]
InquiryState = Literal["new", "open", "answered", "closed"]


class TenantInquiryTicket(ExactModel):
    """The service ticket an inquiry became: its number and state in the tickets module (`final`: closed or cancelled - or deleted)."""
    id: str
    number: int
    status: str
    final: bool


class TenantInquiry(ExactModel):
    """One inquiry. `new`: none of its addressees opened it yet. `card_removed`: the resident card was removed since (its name may be
    empty once the card was purged - the screen says "former resident")."""
    id: str
    building_id: str
    building: str
    unit_id: str
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    card_id: str
    card_name: str
    card_removed: bool
    addressed_to: Addressee
    subject: str
    state: InquiryState
    new: bool
    photos: int
    ticket: TenantInquiryTicket | None
    created_at: str
    updated_at: str
    last_resident_at: str
    revision: int


class TenantInquiryCounts(ExactModel):
    new: int
    open: int
    answered: int
    closed: int


class TenantInquiryPage(ExactModel):
    """A page of the inbox (newest activity first); `next` is the cursor of the following page; `counts` count every inquiry the caller
    may see, by state (the filters do not change them)."""
    inquiries: list[TenantInquiry]
    next: str | None
    counts: TenantInquiryCounts


class TenantInquiryPhoto(ExactModel):
    id: str
    width: int
    height: int


class TenantInquiryMessage(ExactModel):
    """One message of the conversation. `author_name`: the operator's name for an answer, empty for the resident (the screen shows the
    card's name). `canned`: the answer started from a canned reply."""
    id: str
    author_kind: Literal["resident", "user"]
    author_name: str
    body: str
    at: str
    canned: bool
    photo: TenantInquiryPhoto | None


class TenantInquiryActions(ExactModel):
    """What the caller may do now. `ticket`: the tickets module is on, the inquiry has no ticket, it is not closed and the caller holds
    `tickets.create` (the department is checked when the ticket is created)."""
    reply: bool
    close: bool
    ticket: bool


class TenantInquiryDetail(ExactModel):
    inquiry: TenantInquiry
    messages: list[TenantInquiryMessage]
    actions: TenantInquiryActions


class TenantInquiryReply(ExactModel):
    """A canned reply of the installation."""
    id: str
    title: str
    body: str
    lang: Literal["he", "en"]
    sort_order: int
    revision: int


class TenantInquiryReplies(ExactModel):
    """The canned replies; `can_edit`: the caller holds `tenants.inbox` at the installation."""
    replies: list[TenantInquiryReply]
    can_edit: bool


class TenantInquiryReplyAnswer(ExactModel):
    reply: TenantInquiryReply


class TenantInquiryPurgeable(ExactModel):
    """What a purge of the photos of inquiries closed more than `days` ago would free."""
    days: int
    photos: int
    bytes: int


class TenantInquiryPhotoStorage(ExactModel):
    """The photo storage of inquiries: `used` of `cap` bytes (`level` near at 80 %, full at 95 %), the photos stored, the photo
    quota refusals of the last seven days, and what a purge would free. `can_purge`: the caller holds `tenants.inbox` at the
    installation."""
    used: int
    cap: int
    level: Literal["ok", "near", "full"]
    photos: int
    refused_7d: int
    purgeable: list[TenantInquiryPurgeable]
    can_purge: bool


class TenantInquiryPhotosPurged(ExactModel):
    """A purge: the photos removed and their bytes; `failed`: photos whose file could not be removed (kept for the next try)."""
    photos: int
    bytes: int
    failed: int


class TenantInquiryReplyDeleted(ExactModel):
    ok: bool
    id: str
