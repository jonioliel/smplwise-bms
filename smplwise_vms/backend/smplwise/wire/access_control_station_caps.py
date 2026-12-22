"""Response models of routers/access_control_station_caps.py (STATION-CAPS-2600)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (scripts/wire_ratchet.py): none
UNMODELLED: frozenset[str] = frozenset()

CapabilityState = Literal["supported", "unsupported", "unknown"]


class StationCapability(ExactModel):
    """One capability under the reader's rules: a missing field or an unknown state / source is `unknown` (source null)."""
    state: CapabilityState
    source: str | None
    requires_call: bool | None


class StationCapabilitySet(ExactModel):
    """Arx's capability names (services/wiskey_station_caps.py CAPABILITIES)."""
    video: StationCapability
    snapshot: StationCapability
    audio_receive: StationCapability
    talk: StationCapability
    relays: StationCapability
    writes_users: StationCapability
    writes_cards: StationCapability
    writes_pin: StationCapability
    writes_qr: StationCapability
    writes_schedules: StationCapability
    events: StationCapability


class StationCapabilities(ExactModel):
    """One station's capabilities as WisKey reported them (an unknown provider or schema: every capability unknown)."""
    station_id: str
    provider: str | None
    provider_known: bool
    schema_known: bool
    model: str | None
    firmware: str | None
    checked_at: str | None
    relay_count: int | None
    event_types: list[str] | None
    capabilities: StationCapabilitySet
    # AKUVOX-READONLY-2610: a station of a manufacturer Arx connects read only (only video, snapshot and events can be offered), and
    # where its health comes from (null for a manufacturer this reader does not know)
    read_only: bool
    # STATION-AKUVOX-NO-ACCOUNT-2780: the report says nothing about this station's actions and the administrator's switch keeps today's
    # behaviour: what is `unknown` is offered as before (never at a read-only station)
    unknown_as_before: bool
    health_source: Literal["hikvision_health_get", "akuvox_diagnostics_sensor"] | None


class AccessControlStationCaps(ExactModel):
    """`mode`: reported (the gate allows `supported` only) / not_reported (an old WisKey: today's behaviour) / unavailable (offered but
    not read); `stale`: the last read failed and these are the last verified stations; `fallback`: `unavailable` with nothing verified
    before and the administrator's switch `access.station_caps_only_when_read` on (the default) - the screens keep today's behaviour and
    say the capabilities could not be read (false: an `unavailable` answer allows nothing). `model` / `firmware` are null for a caller
    without the station's technical level."""
    mode: Literal["reported", "not_reported", "unavailable"]
    reason: str | None
    fetched_at: str | None
    stale: bool
    fallback: bool
    stations: list[StationCapabilities]
