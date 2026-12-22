"""Models of the residents' gate answers that the residents' page and app read (TENANTS-GATE-2690; design
docs/security/TENANTS_RESIDENT_GATE.md). The gate's routes live in its own closed inner app (services/tenants/gate_app.py), not in an
operator router, and the gate modules may not import this package (their import allow-list) - so these models are written to
`frontend/src/api/generated/wire-tenants-resident.ts` as a NON_ROUTE file of scripts/gen_wire_types.py, and
tests/test_tenants_gate_2690.py checks that the real answer of `GET /<prefix>/api/me` matches `ResidentMe` key for key."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import UnitName


class ResidentDevice(ExactModel):
    """This device: `kind` is the rules it lives by (`android` only for an app key a Key Attestation vouched for)."""
    id: str
    kind: Literal["android", "browser"]
    label: str
    paired_at: str


class ResidentCardUnit(ExactModel):
    """TENANTS-MULTI-UNIT: one unit of a card - the home unit first (`extra` false), then its extra units."""
    id: str
    label: str
    name: UnitName | None = None  # UNIT-TYPES-2780
    extra: bool


class ResidentCard(ExactModel):
    """One live card of the device's number (a number may sit on several cards). `unit` is the home unit's label; `units` every unit of
    the card (TENANTS-MULTI-UNIT: one person, several units)."""
    id: str
    name: str
    role: Literal["owner", "tenant", "committee", "committee_chair", "committee_treasurer", "business", "other"]
    building: str
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    lang: Literal["he", "en"]
    units: list[ResidentCardUnit] = []


class ResidentConsent(ExactModel):
    """The WhatsApp consent of the cards: `asked` = the page should ask now; `answer` = the one answer of all cards, or null."""
    asked: bool
    answer: Literal["yes", "no"] | None


class ResidentTimeouts(ExactModel):
    """TENANTS-ANSWERS-A-2690 (owner Q57): how long the gate waits for a request's body - a JSON body (`request_ms`), a JSON body of a
    network that sends slowly (`slow_ms`), a photo upload (`upload_ms`). The page waits a little longer than these for an answer, then
    stops and offers to try again (nothing is half stored: every write carries its request id)."""
    request_ms: int
    slow_ms: int
    upload_ms: int


class ResidentLogos(ExactModel):
    """TENANTS-ANSWERS-A-2690 (owner Q35): the first screen's logos - ours (drawn by the page itself) on or off, and the developer's
    company logo as a file name under the gate's `/logo/` route (null: none, or switched off)."""
    ours: bool
    developer: str | None


class ResidentBuilding(ExactModel):
    """`GET /<prefix>/api/building` (the link's public face, first screen): the building's public name, the organisation shown above it
    ('' when `show_site_name` is off), the site kind and language; TENANTS-ANSWERS-A-2690: the page's name ('' = the page's own "My
    building"), the logos and the timeouts; TENANTS-PRIVACY-NOTICE-LINK-2730: `privacy_notice_url`, the management's https link to its
    privacy notice ('' = none: the page shows nothing)."""
    building: str
    organization: str
    kind: str
    lang: str
    page_name: str
    show_site_name: bool
    privacy_notice_url: str
    logos: ResidentLogos
    timeouts: ResidentTimeouts


class ResidentCommitteeCan(ExactModel):
    """TENANTS-COMMITTEE-MODE-2740: what this member may do in committee mode under the building's settings (committee.capacity_can)."""
    inquiries: bool
    messages: bool
    payments: bool
    schedules: bool


class ResidentCommitteeBuilding(ExactModel):
    """TENANTS-COMMITTEE-BUILDING-PICKER-2750: one building where this phone has a committee place - its id (what the page sends in
    `X-Gate-Committee` with every committee request), its name, and the place there (state, capacity, powers)."""
    id: str
    name: str
    state: Literal["on", "ask", "pending"]
    capacity: Literal["chair", "treasurer", "member"]
    can: ResidentCommitteeCan


class ResidentCommittee(ExactModel):
    """TENANTS-COMMITTEE-MODE-2740: committee mode of this phone - `on` (the seat is open), `ask` (the phone is not approved yet: the
    page offers to ask the management), `pending` (the request waits). Sent only for a card with an active membership in a building whose
    committee mode is on; never kept on the phone (the page drops it before it saves anything). TENANTS-COMMITTEE-BUILDING-PICKER-2750:
    `buildings`, every building with a place, in the gate's order (two or more: the page shows a picker); the top-level keys are the
    place a request that names no building gets."""
    state: Literal["on", "ask", "pending"]
    capacity: Literal["chair", "treasurer", "member"]
    can: ResidentCommitteeCan
    buildings: list[ResidentCommitteeBuilding] = []


class ResidentMe(ExactModel):
    """`GET /<prefix>/api/me`. `consent_editable`: the resident may change their own WhatsApp consent - the same decision as
    `POST /<prefix>/api/consent` (gate_app.consent_editable); false while the management keeps the consent. A page that reads an older
    gate without the key keeps its earlier behaviour. `features`: the gate routers merged on this installation. `privacy_behalf`
    (TENANTS-PRIVACY-ON-BEHALF, the owner's M1 decision): the open privacy requests the management recorded on this person's behalf -
    the home screen tells them and points to "I did not ask for it" (a page reading an older gate without the key shows nothing).
    `committee` (TENANTS-COMMITTEE-MODE-2740): committee mode, only for a committee member's phone."""
    device: ResidentDevice
    cards: list[ResidentCard]
    consent: ResidentConsent
    consent_editable: bool
    new_devices: int
    privacy_behalf: int
    features: list[str]
    timeouts: ResidentTimeouts
    committee: ResidentCommittee | None = None  # TENANTS-COMMITTEE-MODE-2740: absent unless this phone is a committee member's


MODELS: tuple[type[ExactModel], ...] = (ResidentMe, ResidentDevice, ResidentCard, ResidentConsent, ResidentTimeouts, ResidentLogos,
                                        ResidentBuilding, ResidentCardUnit, ResidentCommittee, ResidentCommitteeCan)
