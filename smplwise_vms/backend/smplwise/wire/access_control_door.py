"""Response models of routers/access_control_door.py (WIRE-ACCESS-2580, code review 07:F8 step 2): the door release answer.

`POST /intercom/stations/{station_id}/release` answers one of two shapes, by the door transport (`doors.trusted_path`,
services/trusted_door.py): the interim transport (`stations/test_unlock` through the feed) answers the feed's command reply
(`state`, `configured`, `last_error`, `fetched_at`, `release`, `sync`) plus `command_id`, `door_request_id` and `note`; the signed
transport (`door_open` through the bridge) answers `release`, `command_id`, `door_request_id` and `note` only. One model with the feed's
keys optional (absent, never null, on the signed transport). `release.accepted` is always `true` here: anything short of WisKey's
acceptance is an error answer (`details.outcome`), and acceptance is never a confirmation that the door moved."""
from __future__ import annotations

from typing import Any

from . import ExactModel, Num

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class AccessControlDoorReleaseAccepted(ExactModel):
    accepted: bool


class AccessControlDoorReleaseSync(ExactModel):
    """The feed's state at the time of the answer (services/intercom_sync.py IntercomState.as_dict)."""
    state: str
    connected: bool
    last_error: Any
    reconnects: Num
    started_at: str | None
    fetched_at: str | None
    refreshes: Num
    sequence: Num
    wiskey_version: str | None


class AccessControlDoorRelease(ExactModel):
    """WisKey ACCEPTED one release of the station's relay ("sent"); not a confirmation that the door moved (`note` says so)."""
    state: str = None  # the interim transport only (the feed's reply)
    configured: bool = None
    last_error: Any = None
    fetched_at: str | None = None
    release: AccessControlDoorReleaseAccepted
    sync: AccessControlDoorReleaseSync = None
    command_id: str
    door_request_id: str
    note: str
