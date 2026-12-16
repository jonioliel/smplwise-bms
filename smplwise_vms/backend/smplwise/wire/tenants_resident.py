"""Models of the residents' gate answers that the residents' page and app read (TENANTS-GATE-2690; design
docs/security/TENANTS_RESIDENT_GATE.md). The gate's routes live in its own closed inner app (services/tenants/gate_app.py), not in an
operator router, and the gate modules may not import this package (their import allow-list) - so these models are written to
`frontend/src/api/generated/wire-tenants-resident.ts` as a NON_ROUTE file of scripts/gen_wire_types.py, and
tests/test_tenants_gate_2690.py checks that the real answer of `GET /<prefix>/api/me` matches `ResidentMe` key for key."""
from __future__ import annotations

from typing import Literal

from . import ExactModel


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
    extra: bool


class ResidentCard(ExactModel):
    """One live card of the device's number (a number may sit on several cards). `unit` is the home unit's label; `units` every unit of
    the card (TENANTS-MULTI-UNIT: one person, several units)."""
    id: str
    name: str
    role: Literal["owner", "tenant", "committee", "committee_chair", "committee_treasurer", "business", "other"]
    building: str
    unit: str
    lang: Literal["he", "en"]
    units: list[ResidentCardUnit] = []


class ResidentConsent(ExactModel):
    """The WhatsApp consent of the cards: `asked` = the page should ask now; `answer` = the one answer of all cards, or null."""
    asked: bool
    answer: Literal["yes", "no"] | None


class ResidentMe(ExactModel):
    """`GET /<prefix>/api/me`. `consent_editable`: the resident may change their own WhatsApp consent - the same decision as
    `POST /<prefix>/api/consent` (gate_app.consent_editable); false while the management keeps the consent. A page that reads an older
    gate without the key keeps its earlier behaviour. `features`: the gate routers merged on this installation."""
    device: ResidentDevice
    cards: list[ResidentCard]
    consent: ResidentConsent
    consent_editable: bool
    new_devices: int
    features: list[str]


MODELS: tuple[type[ExactModel], ...] = (ResidentMe, ResidentDevice, ResidentCard, ResidentConsent, ResidentCardUnit)
