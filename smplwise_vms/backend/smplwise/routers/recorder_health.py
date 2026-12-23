"""Recorder health (CR-026): the per-recorder health cards of הגדרות › בריאות ועבודות and their thresholds.

- GET  /recorder-health            the cards (whoever may read the recorders: system.configure or any NVR permission)
- POST /recorder-health/check      one fresh pass now (system.configure; at most every 15 s; device reads only)
- GET  /recorder-health/settings   the thresholds with their ranges and the cameras a per-camera choice can name (system.configure)
- PUT  /recorder-health/settings   change thresholds (system.configure, audited)

Names and states only: never an address, a credential, a serial number or a MAC. The path is not under /recorders/ so it
cannot be taken for a recorder id."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Body, Depends, Request

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..db import database_of, unlocked
from ..i18n import localize_for
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import recorder_health as rh
from ..services.page_sources import Sources
from .recorders import PERMISSION, READ_PERMISSIONS, _may_read
from ._common import rid as _rid

router = APIRouter()


def _cards(request: Request, conn: sqlite3.Connection, principal: Principal) -> Any:
    """The cards of the recorders open to the caller (PAGE-ACCESS-2770-SWEEP), in his language."""
    sources = Sources(conn, principal)
    return localize_for(conn, principal, [r for r in rh.view(conn, settings_of(request)) if sources.recorder(r["id"], *READ_PERMISSIONS)])


def _settings_answer(conn: sqlite3.Connection, principal: Principal, values: dict[str, Any]) -> dict[str, Any]:
    """The thresholds; what they say about a recorder or a camera closed to the caller is left out (`_keep_closed` puts it back on a save)."""
    sources = Sources(conn, principal)
    closed = sources.closed_cameras(PERMISSION)
    return {"values": {**values, rh.CONTINUOUS_KEY: [r for r in values[rh.CONTINUOUS_KEY] if sources.recorder(r, PERMISSION)],
                       rh.CAMERA_KEY: {k: v for k, v in values[rh.CAMERA_KEY].items() if k not in closed}},
            "ranges": rh.ranges(), "cameras": [c for c in rh.camera_choices(conn) if c["id"] not in closed]}


def _keep_closed(conn: sqlite3.Connection, principal: Principal, changes: dict[str, Any]) -> dict[str, Any]:
    """A save replaces the two lists whole, and a narrowed caller was shown only his part of them: the rest stays as it is."""
    sources = Sources(conn, principal)
    if not sources.narrowed:
        return changes
    now, closed, out = rh.thresholds(conn), sources.closed_cameras(PERMISSION), dict(changes)
    if rh.CONTINUOUS_KEY in out:
        out[rh.CONTINUOUS_KEY] = sorted({r for r in out[rh.CONTINUOUS_KEY] if sources.recorder(r, PERMISSION)}
                                        | {r for r in now[rh.CONTINUOUS_KEY] if not sources.recorder(r, PERMISSION)})
    if rh.CAMERA_KEY in out:
        out[rh.CAMERA_KEY] = dict(sorted({**{k: v for k, v in out[rh.CAMERA_KEY].items() if k not in closed},
                                          **{k: v for k, v in now[rh.CAMERA_KEY].items() if k in closed}}.items()))
    return out


@router.get("/recorder-health")
def get_health(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """CR-026: the health card of every monitored recorder (names and states only; never an address or a credential)."""
    _may_read(conn, principal)
    th = rh.thresholds(conn)
    # SEC-2590-FIXES: the cards' catalogue texts (the push events row) in the reader's language
    return {"recorders": _cards(request, conn, principal), "interval_s": th["interval_s"],
            "can_manage": authorize(conn, principal, PERMISSION, INSTALLATION).allowed}


@router.post("/recorder-health/check")
def check(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """CR-026: one fresh read-only health pass of every recorder now (at most every 15 s), then the cards."""
    require(conn, principal, PERMISSION, INSTALLATION)
    db = database_of(conn)
    ran = False
    if db is not None:
        with unlocked(conn):
            ran = rh.check_now(db, settings_of(request))
    return {"checked": ran, "recorders": _cards(request, conn, principal)}


@router.get("/recorder-health/settings")
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """CR-026: the recorder health thresholds with their defaults and ranges."""
    require(conn, principal, PERMISSION, INSTALLATION)
    return _settings_answer(conn, principal, rh.thresholds(conn))


@router.put("/recorder-health/settings")
def put_settings(request: Request, body: dict[str, Any] = Body(...), principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """CR-026: change recorder health thresholds (validated against their ranges; audited)."""
    require(conn, principal, PERMISSION, INSTALLATION)
    changes = _keep_closed(conn, principal, rh.validate(body))
    values = rh.save_thresholds(conn, changes)
    audit(conn, actor=principal, action="recorder_health.settings", decision="allowed", resource_type="settings", resource_id=rh.SETTING_KEY,
          request_id=_rid(request), details={"changed": sorted(changes)})
    return _settings_answer(conn, principal, values)
