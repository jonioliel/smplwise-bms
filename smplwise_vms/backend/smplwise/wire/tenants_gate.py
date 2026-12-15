"""Response models of routers/tenants_devices.py (TENANTS-GATE-2690; design docs/security/TENANTS_RESIDENT_GATE.md sections 5, 6, 9).
The operator's view of a card's paired phones and of its number's pairing state. Nothing here is a secret: no credential, no key, no
link value outside `TenantGateLink.url`, no number (the device is bound to the number's keyed hash, which never leaves the server)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

DeviceKind = Literal["android", "browser"]
DeviceState = Literal["active", "pending_approval"]


class TenantDevice(ExactModel):
    """One paired phone or browser of the card's number. `last_seen_at` is rounded to the hour."""
    id: str
    kind: DeviceKind
    label: str
    state: DeviceState
    paired_at: str
    last_seen_at: str
    app_version: str


class TenantPairingState(ExactModel):
    """The number's pairing state: `paused` after three failed attempts within a day (new pairings only, until `paused_until`);
    `attempts_today` counts code requests of the last 24 hours (the caps: 1 a minute, 3 an hour, 6 a day)."""
    paused: bool
    paused_until: str | None
    attempts_today: int
    last_attempt_at: str | None


class TenantCardDevices(ExactModel):
    card_id: str
    devices: list[TenantDevice]
    pairing: TenantPairingState


class TenantDeviceEnded(ExactModel):
    ok: bool
    id: str


class TenantGateLink(ExactModel):
    """The residents' link of a building: the page address with the link in its fragment (never in a path or a query)."""
    building_id: str
    url: str
