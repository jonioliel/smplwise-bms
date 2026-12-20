"""Response models of routers/tenants_devices.py (TENANTS-GATE-2690; design docs/security/TENANTS_RESIDENT_GATE.md sections 5, 6, 9).
The operator's view of a card's paired phones and of its number's pairing state. Nothing here is a secret: no credential, no key, no
link value, no number (the device is bound to the number's keyed hash, which never leaves the server). Named after its router, as every
wire module is (TENANTS-LINK-2690 moved it from wire/tenants_gate.py); the building's link is row LINK's (wire/tenants_link.py)."""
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


JoinCodeReason = Literal["spent"]


class TenantPairingState(ExactModel):
    """The number's pairing state: `paused` after three failed attempts within a day (new pairings only, until `paused_until`);
    `attempts_today` counts code requests of the last 24 hours (the caps: 1 a minute, 3 an hour, 6 a day).
    GATE-JOIN-CODE-EXHAUSTED-HINT-2750: `join_code` - why the number's live join code no longer lets an attempt in, from a closed list:
    `spent` while the number is held and the attempts through the hold since the code was made spent their five tries (a new code is
    needed); null otherwise, and always null for a caller without `system.configure` (the join code's permission)."""
    paused: bool
    paused_until: str | None
    attempts_today: int
    last_attempt_at: str | None
    join_code: JoinCodeReason | None = None


class TenantCardDevices(ExactModel):
    card_id: str
    devices: list[TenantDevice]
    pairing: TenantPairingState


class TenantDeviceEnded(ExactModel):
    ok: bool
    id: str


class TenantJoinCode(ExactModel):
    """TENANTS-ANSWERS-A-2690 (owner Q58): the system administrator's one-time join code for a number that refused WhatsApp - shown
    ONCE, in this answer only (stored as a keyed hash); `minutes` it stays valid; `expires_at` UTC. Never sent by WhatsApp.
    GATE-JOIN-CODE-EDGES: `held_until` - until when (UTC) the number's new pairings are held as the code is made (the pause, or a
    per-number cap that lasts; the same time as the card's `pairing_blocked_until`), else null. The code lets the resident's next attempt
    through the hold; a card read before the hold began is read again, so its hold row tells the administrator."""
    code: str
    minutes: int
    expires_at: str
    held_until: str | None = None
