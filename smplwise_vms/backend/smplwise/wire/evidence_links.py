"""Response models of routers/evidence_links.py (EVIDENCE-LINK-2680)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

State = Literal["waiting", "opened", "blocked", "expired", "ended"]
EndedReason = Literal["manual", "expired", "case_deleted", "user_inactive", "rights_changed", "module_key", "switched_off"]
Missing = Literal["module", "option", "listener", "address", "key"]


class EvidenceLinkRange(ExactModel):
    min: int
    max: int
    default: int


class EvidenceLinkRanges(ExactModel):
    hours: list[int]
    downloads: EvidenceLinkRange
    max_mb: EvidenceLinkRange


class EvidenceLinkValues(ExactModel):
    enabled: bool
    hours: int
    downloads: int
    max_mb: int


class EvidenceLinkSettings(ExactModel):
    """The administrator's settings; `missing` = what keeps a link from opening outside, in the order to fix it; `open` = links open now."""
    values: EvidenceLinkValues
    ranges: EvidenceLinkRanges
    missing: list[Missing]
    open: int


class EvidenceLinkCode(ExactModel):
    """The access code's state, never the code: `active` (waits), `used` (a device entered it), `blocked` (too many wrong guesses)."""
    state: Literal["active", "used", "blocked"]
    issued_at: str
    wrong: int
    wrong_max: int


class EvidenceLinkDevice(ExactModel):
    """The device that entered the code and the name its holder stated; `open` = it can still read."""
    name: str | None
    device: str | None
    at: str
    open: bool


class EvidenceLink(ExactModel):
    """One link as the sender sees it. `recipient` is the sender's own label; `title` and `message` are what the recipient reads; `sha256` is the
    value of the whole package and `key_id` the installation's signing key."""
    id: str
    state: State
    recipient: str
    title: str
    message: str
    created_at: str
    created_by: str
    expires_at: str
    ended_at: str | None
    ended_reason: EndedReason | None
    ended_by: str | None
    files: int
    bytes: int
    sha256: str
    key_id: str
    max_downloads: int
    downloads: int
    code: EvidenceLinkCode
    device: EvidenceLinkDevice | None


class EvidenceLinkDefaults(ExactModel):
    hours: int
    downloads: int
    max_mb: int


class EvidenceLinkList(ExactModel):
    enabled: bool
    can_share: bool
    missing: list[Missing]
    defaults: EvidenceLinkDefaults
    ranges: EvidenceLinkRanges
    links: list[EvidenceLink]


class EvidenceLinkCreated(ExactModel):
    """The address to send and the access code to tell by another way; the code is in this answer only."""
    link: EvidenceLink
    url: str
    code: str


class EvidenceLinkFile(ExactModel):
    """`file` is its number in the package; 0 is the whole package."""
    file: int
    kind: Literal["package", "clip", "snapshot", "notes"]
    name: str
    camera: str | None
    from_at: str | None
    to_at: str | None
    bytes: int
    sha256: str
    downloads: int


class EvidenceLinkEvent(ExactModel):
    id: int
    at: str
    kind: Literal["created", "code_issued", "opened", "code_wrong", "code_blocked", "unlocked", "refused", "left", "download", "sent", "match_reported",
                  "mismatch_reported", "ended"]
    file: str | None
    device: str | None
    name: str | None
    detail: str | None


class EvidenceLinkDetail(ExactModel):
    link: EvidenceLink
    files: list[EvidenceLinkFile]
    events: list[EvidenceLinkEvent]


class EvidenceLinkWithdrawn(ExactModel):
    changed: bool
    link: EvidenceLink
