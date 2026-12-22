"""Recording proof (RECORDING-PROOF-2640): every night, did each camera record yesterday without gaps, and does its recorder keep the
required days.

- GET  /recording-proof                     the newest night per camera, the night's progress and counts (system.configure or
                                            reports.building, installation)
- POST /recording-proof/check               check yesterday again from the next pass on (system.configure; at most every 10 minutes)
- GET  /recording-proof/settings            the switch, required days, gap threshold, check hour, excluded cameras, per-camera targets
- PUT  /recording-proof/settings            change them (system.configure, audited)
- GET  /recording-proof/month?month=        the month of the certificate (reports.building, installation)
  REPORTS-SCOPE-2660: a camera that a deny takes away from the reader (on the camera, its floor, building or site) is left out of the
  newest night (also after "check again") and of the month, every count over the cameras shown, `hidden` saying how many
  (the signed monthly certificate, also at GET /recording-proof/certificate.pdf: routers/recording_certificate.py, RECORDING-CERT-2650)

Recipients and channels of the alert are the notification policy of `recording.proof` (PUT /notify/policies/recording.proof). Names,
states and numbers only. Nothing here talks to a device: the night's reads are the poller's (services/recording_proof.py)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Body, Depends, Query, Request

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import database_of, unlocked
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import recording_proof as rp
from ..services.access import denied_cameras
from ..services.page_sources import Sources
from ._common import rid as _rid
from ..wire import recording_proof as W
from ..wire import wire

router = APIRouter()
MANAGE = "system.configure"
REPORTS = "reports.building"


def _rights(conn: sqlite3.Connection, principal: Principal) -> tuple[bool, bool]:
    return authorize(conn, principal, MANAGE, INSTALLATION).allowed, authorize(conn, principal, REPORTS, INSTALLATION).allowed


def _answer(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    manage, reports = _rights(conn, principal)
    if not (manage or reports):
        require(conn, principal, REPORTS, INSTALLATION)  # the uniform 403 (audited)
    # REPORTS-SCOPE-2660: a deny of either right that opens this answer takes its cameras out of it (services/access.denied_cameras)
    return {**rp.view(conn, hidden=denied_cameras(conn, principal, MANAGE, REPORTS)), "can_manage": manage, "can_certificate": reports}


@router.get("/recording-proof", **wire(W.RecordingProofResults))
def get_results(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: per camera the newest night's result (gaps, days kept against the target), the night's progress and counts."""
    return _answer(conn, principal)


@router.post("/recording-proof/check", **wire(W.RecordingProofCheck))
def check(principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: yesterday is checked again from the next pass on (system.configure; at most every 10 minutes)."""
    require(conn, principal, MANAGE, INSTALLATION)
    if not rp.load(conn)["enabled"]:
        raise ApiError(409, "recording_proof_off", "הוכחת ההקלטה כבויה.")
    db = database_of(conn)
    ran = False
    if db is not None:
        with unlocked(conn):
            ran = rp.check_now(db)
    return {**_answer(conn, principal), "checked": ran}


def _settings_answer(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    values, closed = rp.load(conn), Sources(conn, principal).closed_cameras(MANAGE)  # PAGE-ACCESS-2770-SWEEP: what is said about a closed camera
    return {"values": {**values, rp.EXCLUDED_KEY: [c for c in values[rp.EXCLUDED_KEY] if c not in closed],
                       rp.TARGETS_KEY: {c: v for c, v in values[rp.TARGETS_KEY].items() if c not in closed}},
            "ranges": rp.ranges(), "cameras": [c for c in rp.camera_choices(conn) if c["id"] not in closed], "source": rp.SOURCE}


def _keep_closed(conn: sqlite3.Connection, principal: Principal, changes: dict[str, Any]) -> dict[str, Any]:
    """A save replaces the two per-camera lists whole and a limited caller was shown only his part of them: the rest stays as it is."""
    closed = Sources(conn, principal).closed_cameras(MANAGE)
    if not closed:
        return changes
    now, out = rp.load(conn), dict(changes)
    if rp.EXCLUDED_KEY in out:
        out[rp.EXCLUDED_KEY] = sorted((set(out[rp.EXCLUDED_KEY]) - closed) | (set(now[rp.EXCLUDED_KEY]) & closed))
    if rp.TARGETS_KEY in out:
        out[rp.TARGETS_KEY] = dict(sorted({**{c: v for c, v in out[rp.TARGETS_KEY].items() if c not in closed},
                                           **{c: v for c, v in now[rp.TARGETS_KEY].items() if c in closed}}.items()))
    return out


@router.get("/recording-proof/settings", **wire(W.RecordingProofSettings))
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: the switch, the required days, the gap threshold, the check hour, excluded cameras and per-camera targets."""
    require(conn, principal, MANAGE, INSTALLATION)
    return _settings_answer(conn, principal)


@router.put("/recording-proof/settings", **wire(W.RecordingProofSettings))
def put_settings(request: Request, body: dict[str, Any] = Body(...), principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: change the settings (validated against their ranges; audited)."""
    require(conn, principal, MANAGE, INSTALLATION)
    changes = _keep_closed(conn, principal, rp.validate(body))
    rp.save(conn, changes)
    audit(conn, actor=principal, action="recording_proof.settings", decision="allowed", resource_type="settings", resource_id=rp.SETTING_KEY,
          request_id=_rid(request), details={"changed": sorted(changes), **({"enabled": changes["enabled"]} if "enabled" in changes else {})})
    return _settings_answer(conn, principal)


def _month(conn: sqlite3.Connection, principal: Principal, month: str | None) -> dict[str, Any]:
    require(conn, principal, REPORTS, INSTALLATION)
    try:
        return rp.month_summary(conn, month, hidden=denied_cameras(conn, principal, REPORTS))  # REPORTS-SCOPE-2660
    except rp.MonthError:
        raise field_error("ערך לא תקין.", ["month"], legacy={"field": "month"}) from None


@router.get("/recording-proof/month", **wire(W.RecordingProofMonth))
def get_month(month: str | None = Query(None, max_length=7), principal: Principal = Depends(current_principal_ro),
              conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: the month of the certificate - per camera its recorded hours, gaps and days kept against the target."""
    return _month(conn, principal, month)
