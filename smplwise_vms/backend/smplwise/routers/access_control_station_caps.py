"""STATION-CAPS-2600: the per-station capabilities WisKey reports (`stations/capabilities`), for the door / intercom screens' gate.

    GET /access-control/station-capabilities   `{mode, reason, fetched_at, stale, stations}` (services/wiskey_station_caps.py)

Permission: `access.read` somewhere a station can be (the stations screen's own permission, an audited 403 otherwise). The answer holds the
stations of the served copy the caller sees (`access.read` on the station) and nothing else - the document WisKey answers the add-on
identity is filtered per caller here, like the station list. The browser never names a WisKey command; nothing here writes or reaches a
device. HTTP 200 also when WisKey does not offer the read (`not_reported`: the screens keep today's behaviour) or could not be read
(`unavailable`: the screens offer no action that needs a capability)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request

from ..auth import current_principal_ro, get_read_conn, settings_of
from ..rbac import Principal
from ..services import intercom_authority as ia
from ..services import intercom_sync
from ..services import wiskey_station_caps as caps
from ._common import rid as _rid
from ..wire import access_control_station_caps as W
from ..wire import wire

router = APIRouter()


def _reader(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> ia.Authority:
    """`access.read` somewhere a station can be (an audited 403 otherwise)."""
    return ia.require_anywhere(conn, principal, ia.READ, _rid(request))


@router.get("/access-control/station-capabilities", **wire(W.AccessControlStationCaps))
def station_capabilities(request: Request, auth: ia.Authority = Depends(_reader)) -> dict[str, Any]:
    """The capabilities of the stations the caller sees, as `{mode, reason, fetched_at, stale, stations}`."""
    entry = caps.snapshot(settings_of(request), auth.principal.user_id)
    in_copy = {s.get("id") for s in intercom_sync.SYNC.stations() if isinstance(s, dict)}
    return caps.view(entry, lambda sid: sid in in_copy and auth.station_level(sid) != ia.NONE)
