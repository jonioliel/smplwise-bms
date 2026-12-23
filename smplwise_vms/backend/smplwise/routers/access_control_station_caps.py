"""STATION-CAPS-2600: the per-station capabilities WisKey reports (`stations/capabilities`), for the door / intercom screens' gate.

    GET /access-control/station-capabilities   `{mode, reason, fetched_at, stale, fallback, stations}` (services/wiskey_station_caps.py)

Permission: `access.read` somewhere a station can be (the stations screen's own permission, an audited 403 otherwise). The answer holds the
stations of the served copy the caller sees (`access.read` on the station) and nothing else - the document WisKey answers the add-on
identity is filtered per caller here, like the station list. A station's `model` and `firmware` are its technical part: they are sent
only to a caller whose level on the station is `technical` (`access.stations.read`, as intercom_authority.view_station), null otherwise
(review fixes, Fable 09.12, finding 9). The browser never names a WisKey command; nothing here writes or reaches a device. HTTP 200 also
when WisKey does not offer the read (`not_reported`: the screens keep today's behaviour) or could not be read (`unavailable`: with
`fallback` true - the administrator's switch `access.station_caps_only_when_read`, default on, and nothing verified before - the screens
keep today's behaviour and say the capabilities could not be read; with `fallback` false they offer no action that needs a capability)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request

from ..auth import current_principal_ro, get_read_conn, settings_of
from ..rbac import Principal
from ..services import intercom_authority as ia
from ..services import akuvox_readonly, intercom_sync
from ..services import wiskey_station_caps as caps
from ._common import rid as _rid
from ..wire import access_control_station_caps as W
from ..wire import wire

router = APIRouter()


def _reader(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> ia.Authority:
    """`access.read` somewhere a station can be (an audited 403 otherwise)."""
    return ia.require_anywhere(conn, principal, ia.READ, _rid(request))


@router.get("/access-control/station-capabilities", **wire(W.AccessControlStationCaps))
def station_capabilities(request: Request, auth: ia.Authority = Depends(_reader), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The capabilities of the stations the caller sees, as `{mode, reason, fetched_at, stale, fallback, stations}`."""
    entry = caps.snapshot(settings_of(request), auth.principal.user_id)
    in_copy = {s.get("id") for s in intercom_sync.SYNC.stations() if isinstance(s, dict)}
    # AKUVOX-READONLY-2610: the stations read only NOW (the durable set, the makers of the overview rows and the snapshot, the installation
    # switch `access.akuvox_writes_allowed` applied); such a station the snapshot does not hold is still answered, read only
    settings = settings_of(request)
    allowed = akuvox_readonly.writes_allowed_conn(conn)
    return caps.view(entry, lambda sid: sid in in_copy and auth.station_level(sid) != ia.NONE,
                     technical=lambda sid: auth.station_level(sid) == ia.TECHNICAL, only_when_read_on=caps.only_when_read(conn),
                     read_only=akuvox_readonly.read_only_ids(settings, allowed=allowed), known=akuvox_readonly.labels(settings))
