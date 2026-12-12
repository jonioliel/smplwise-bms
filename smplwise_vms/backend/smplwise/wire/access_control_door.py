"""Response models of routers/access_control_door.py (WIRE-ACCESS-2580, code review 07:F8 step 2): the door release answer.

`POST /intercom/stations/{station_id}/release` answers one of two shapes, by the door transport (`doors.trusted_path`,
services/trusted_door.py): the interim transport (`stations/test_unlock` through the feed) answers the feed's command reply
(`state`, `configured`, `last_error`, `fetched_at`, `release`, `sync`) plus `command_id`, `door_request_id` and `note`; the signed
transport (`door_open` through the bridge) answers `release`, `command_id`, `door_request_id` and `note` only. One model with the feed's
keys optional (absent, never null, on the signed transport). `release.accepted` is always `true` here: anything short of WisKey's
acceptance is an error answer (`details.outcome`), and acceptance is never a confirmation that the door moved. AKUVOX-UNLOCK-2621:
`release.outcome` and `release.verification` are present only when the station's answer carried them (an Akuvox station)."""
from __future__ import annotations

from typing import Any

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class AccessControlDoorReleaseVerification(ExactModel):
    """AKUVOX-UNLOCK-2621: WisKey's relay verification facts of the release, by WisKey's names (services/intercom_sync.py
    release_verification). A relay state is the station's raw status 0 / 1, null without a trusted sample; none of it says the door moved."""
    station_acknowledged: bool | None
    relay_state_before: int | None
    relay_state_after: int | None
    relay_returned_to_initial_state: bool | None


class AccessControlDoorReleaseAccepted(ExactModel):
    accepted: bool
    outcome: str = None  # AKUVOX-UNLOCK-2621: `accepted` | `completed` (Arx's reading: release_outcome); only when the answer carried it
    verification: AccessControlDoorReleaseVerification = None  # AKUVOX-UNLOCK-2621: only when the station's answer carried facts
    signed: bool = None  # review 2630 L3: `true` on the signed transport's answer (the bridge says WisKey received it) - it reads `received`
    unverified: bool = None  # AKUVOX-CONTRACT-2631: `true` on an Akuvox station's `{accepted: true}` without facts - it reads `received`


class AccessControlDoorRelease(ExactModel):
    """WisKey ACCEPTED one release of the station's relay ("sent"); not a confirmation that the door moved (`note` says so)."""
    state: str = None  # the interim transport only (the feed's reply)
    configured: bool = None
    last_error: Any = None
    fetched_at: str | None = None
    release: AccessControlDoorReleaseAccepted
    sync: Any = None  # the feed's state (services/intercom_sync.py IntercomState.as_dict); the screens do not read it
    command_id: str
    door_request_id: str
    note: str
