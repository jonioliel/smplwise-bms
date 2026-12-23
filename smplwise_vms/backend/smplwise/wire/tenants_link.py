"""Response models of routers/tenants_link.py (TENANTS-LINK-2690; design docs/changes/CR-TENANTS-2690.md 8.1, 13 "App link").
The building's app link, the release the residents' gate offers, and the preview / result of sending the link. No number anywhere; the
only link value is inside `TenantLinkView.url` (in its fragment) and the same address in `TenantLobbyPoster.url` (TENANTS-LOBBY-QR-2750)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"GET /tenants/buildings/{building_id}/link/poster.pdf"})  # TENANTS-LOBBY-QR-2750: the poster PDF
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

LinkProblem = Literal["no_folder", "absent", "too_large", "sidecar_invalid", "wrong_app_id", "hash_mismatch", "manifest_mismatch",
                      "unsigned", "debug_signed", "cert_mismatch", "not_release", "no_pin", "signer_mismatch", "min_sdk", "unreadable"]
LinkBlocker = Literal["gate_off", "no_address", "no_channel", "no_page"]
LinkReason = Literal["no_phone", "no_consent", "marketing_consent", "sent_recently", "sent_enough"]


class TenantLinkBuilding(ExactModel):
    id: str
    name: str


class TenantLinkCounts(ExactModel):
    """Live cards of the building by app state: paired (a phone is paired), sent_not_paired (the link was sent, no phone paired),
    not_sent."""
    cards: int
    paired: int
    sent_not_paired: int
    not_sent: int


class TenantAppRelease(ExactModel):
    """The residents' app package the gate offers: version, size and SHA-256 when every check passed; else `problem` says why (for the
    management only - the residents' gate never says why)."""
    available: bool
    version_code: int | None = None
    version_name: str | None = None
    size: int | None = None
    sha256: str | None = None
    problem: LinkProblem | None = None


class TenantLinkPoster(ExactModel):
    """TENANTS-LOBBY-QR-2750: the lobby poster line of the link screen. `code`: the poster code of the live link (printed in the poster's
    foot; a poster with another code opens nothing); `since`: when the live link was made or last replaced (UTC); `last_made_at`: when
    the last poster was made (PDF or print view), None before any; `stale`: posters with another code may still hang - a poster made
    since the last "posters replaced" mark (or the mark itself) carries another code, so it opens nothing; a new poster alone does not
    clear it, a manager's mark does (TENANTS-LOBBY-POSTER-WARNING-2750). Also the answer of that mark."""
    code: str
    since: str | None
    last_made_at: str | None
    stale: bool


class TenantLinkView(ExactModel):
    """The building's app link: `url` is the download page with the link in its fragment (null while the site has no public https
    address: `address_ready` false); `gate_on` false while the residents' gate is off (the link opens nothing then); `page_ready` false
    while this build has no residents' page (the link would open nothing - it is not sent); `can_replace` whether this caller may replace
    the link (`tenants.configure` on the building). `privacy_notice_url` (TENANTS-PRIVACY-NOTICE-LINK-2730): the management's https link to
    its privacy notice for the printed sheet ('' = none)."""
    building_id: str
    building: TenantLinkBuilding
    url: str | None
    address_ready: bool
    gate_on: bool
    page_ready: bool
    can_replace: bool
    privacy_notice_url: str
    counts: TenantLinkCounts
    release: TenantAppRelease
    poster: TenantLinkPoster  # TENANTS-LOBBY-QR-2750


class TenantLinkPerson(ExactModel):
    card_id: str
    name: str
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780


class TenantLinkNotReached(ExactModel):
    reason: LinkReason
    n: int
    people: list[TenantLinkPerson]


class TenantLinkWhatsapp(ExactModel):
    """How many WhatsApp messages leave and in about how many minutes (the residents' share of the shared number); `mapped` false
    when no number serves the residents' messages."""
    count: int
    mapped: bool
    minutes: int | None


class TenantLinkPreview(ExactModel):
    """Who gets the link (never sent before), who gets it again (sent before, still no paired phone), who cannot and why, how many have a
    paired phone already (not in the audience), what stops the whole send, and `plan` - the send must carry it."""
    building_id: str
    gets: list[TenantLinkPerson]
    again: list[TenantLinkPerson]
    again_sends: bool  # TENANTS-ANSWERS-A-2690 Q19: `again` is sent (the setting `invite.resend`, or a send from the card), else only listed
    cannot: list[TenantLinkNotReached]
    paired: int
    recipients: int
    whatsapp: TenantLinkWhatsapp
    blockers: list[LinkBlocker]
    plan: str


class TenantLinkSent(ExactModel):
    batch_id: str
    queued: int


class TenantPosterTexts(ExactModel):
    """TENANTS-LOBBY-QR-2750: the texts of one language of the lobby poster (Hebrew and English are both printed)."""
    title: str
    lead: str
    how: str
    steps: list[str]
    note: str
    foot: str
    privacy: str


class TenantLobbyPoster(ExactModel):
    """TENANTS-LOBBY-QR-2750: the lobby poster of a building - the print view draws it, the PDF route renders the same model. `url` is the
    QR code's text: the building's page address, the same public join link as `TenantLinkView.url`, and nothing else; `site` its host,
    printed under the code; `code` the poster code; `day` the local day it was made (dd.mm.yyyy); `privacy_notice_url` printed in words
    when set ('' = none)."""
    building: TenantLinkBuilding
    url: str
    site: str
    code: str
    since: str | None
    made_at: str
    day: str
    privacy_notice_url: str
    he: TenantPosterTexts
    en: TenantPosterTexts
